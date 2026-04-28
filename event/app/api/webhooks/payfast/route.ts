import { NextResponse, type NextRequest } from "next/server";
import { postBackValidate, verifyItnSignature } from "@/lib/payfast";
import { fulfilOrder } from "@/lib/fulfil";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * PayFast ITN handler.
 * Validation chain (per PayFast docs):
 *  1. Signature check (MD5 of received fields + passphrase)
 *  2. Post-back to PayFast validate URL → expect "VALID"
 *  3. Amount matches order in DB
 *  4. Order exists and is for this merchant
 * Only after all 4 do we fulfil.
 */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const params = new URLSearchParams(raw);
  // Keep ordered map (insertion order = received order) for sig check.
  const fields: Record<string, string> = {};
  for (const [k, v] of params.entries()) fields[k] = v;

  if (!verifyItnSignature(fields)) {
    console.warn("[payfast itn] signature mismatch", { ref: fields.m_payment_id });
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  const valid = await postBackValidate(raw).catch((e) => {
    console.error("[payfast itn] postback failed", e);
    return false;
  });
  if (!valid) {
    return NextResponse.json({ error: "postback invalid" }, { status: 401 });
  }

  const reference = fields.m_payment_id;
  if (!reference) return NextResponse.json({ error: "missing m_payment_id" }, { status: 400 });

  const sb = supabaseAdmin();
  const { data: order, error } = await sb
    .from("orders")
    .select("id, total_cents, status")
    .eq("gateway_reference", reference)
    .maybeSingle();
  if (error || !order) {
    console.warn("[payfast itn] order not found", reference);
    return NextResponse.json({ error: "order not found" }, { status: 404 });
  }

  const grossCents = Math.round(parseFloat(fields.amount_gross ?? "0") * 100);
  if (grossCents !== order.total_cents) {
    console.warn("[payfast itn] amount mismatch", {
      reference,
      expected: order.total_cents,
      got: grossCents,
    });
    return NextResponse.json({ error: "amount mismatch" }, { status: 400 });
  }

  // Persist PayFast's own ID for support/reconciliation.
  if (fields.pf_payment_id) {
    await sb
      .from("orders")
      .update({ pf_payment_id: fields.pf_payment_id })
      .eq("id", order.id);
  }

  if (fields.payment_status === "COMPLETE") {
    try {
      await fulfilOrder(reference, new Date().toISOString());
    } catch (err) {
      console.error("[payfast itn] fulfil failed", err);
      return NextResponse.json({ error: "fulfil failed" }, { status: 500 });
    }
  } else {
    console.info("[payfast itn] non-complete status", fields.payment_status);
  }

  return NextResponse.json({ received: true });
}
