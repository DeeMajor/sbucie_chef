import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { initializeTransaction, newReference } from "@/lib/paystack";
import { getEventBySlug, getInventory, supabaseAdmin } from "@/lib/supabase";
import { resolveBps, splitFee } from "@/lib/fee";

const EVENT_SLUG = process.env.NEXT_PUBLIC_EVENT_SLUG ?? "bloom-evolve";

const Schema = z.object({
  buyer_name: z.string().trim().min(2).max(120),
  buyer_email: z.string().trim().toLowerCase().email(),
  buyer_phone: z.string().trim().max(40).optional().or(z.literal("")),
  qty: z.coerce.number().int().min(1).max(10),
  attendee_names: z.array(z.string().trim().min(1).max(80)),
});

function publicOrigin(req: NextRequest): string {
  // Prefer explicit public site URL over req.url, which behind a reverse proxy
  // can resolve to the internal upstream (e.g. localhost:3041) instead of the
  // public domain.
  return (process.env.NEXT_PUBLIC_SITE_URL ?? new URL(req.url).origin).replace(/\/$/, "");
}

export async function POST(req: NextRequest) {
  const origin = publicOrigin(req);
  const home = `${origin}/bloom-evolve`;

  const form = await req.formData();
  const parsed = Schema.safeParse({
    buyer_name: form.get("buyer_name"),
    buyer_email: form.get("buyer_email"),
    buyer_phone: form.get("buyer_phone") ?? "",
    qty: form.get("qty"),
    attendee_names: form.getAll("attendee_names").map((v) => String(v)),
  });

  if (!parsed.success) {
    return NextResponse.redirect(`${home}?error=invalid#tickets`, 303);
  }
  if (parsed.data.attendee_names.length !== parsed.data.qty) {
    return NextResponse.redirect(`${home}?error=names#tickets`, 303);
  }

  const ev = await getEventBySlug(EVENT_SLUG);
  if (!ev || ev.price_cents <= 0) {
    return NextResponse.redirect(`${home}?error=closed#tickets`, 303);
  }

  const inv = await getInventory(EVENT_SLUG);
  const remaining = inv?.remaining ?? ev.capacity;
  if (parsed.data.qty > remaining) {
    return NextResponse.redirect(`${home}?error=sold-out#tickets`, 303);
  }

  const total_cents = ev.price_cents * parsed.data.qty;
  const fee = splitFee(total_cents, resolveBps(ev.dev_fee_bps));
  const reference = newReference();

  const sb = supabaseAdmin();
  const { data: order, error: orderErr } = await sb
    .from("orders")
    .insert({
      event_id: ev.id,
      buyer_email: parsed.data.buyer_email,
      buyer_name: parsed.data.buyer_name,
      buyer_phone: parsed.data.buyer_phone || null,
      qty: parsed.data.qty,
      attendee_names: parsed.data.attendee_names,
      total_cents,
      dev_fee_cents: fee.dev_fee_cents,
      client_net_cents: fee.client_net_cents,
      fee_bps_at_sale: fee.bps,
      paystack_reference: reference,
      status: "pending",
    })
    .select("id")
    .single();
  if (orderErr || !order) {
    console.error("order insert failed", orderErr);
    return NextResponse.redirect(`${home}?error=server#tickets`, 303);
  }

  // Manual EFT: skip Paystack — buyer is shown bank details, admin marks paid later.
  if ((process.env.PAYMENT_MODE ?? "paystack").toLowerCase() === "manual_eft") {
    return NextResponse.redirect(
      `${origin}/bloom-evolve/pay-by-eft?ref=${encodeURIComponent(reference)}`,
      303,
    );
  }

  const callbackUrl = `${origin}/bloom-evolve/success`;

  // Multi-account split (when client has Paystack subaccount).
  // Two ways to wire dev fee → platform:
  //  1. PAYSTACK_SPLIT_CODE: pre-built split (dashboard → Splits) — preferred for fixed %
  //  2. PAYSTACK_SUBACCOUNT_CODE + transaction_charge: route to client subaccount,
  //     deduct dev_fee_cents to platform.
  const splitCode = process.env.PAYSTACK_SPLIT_CODE?.trim() || null;
  const subaccount = process.env.PAYSTACK_SUBACCOUNT_CODE?.trim() || null;

  try {
    const init = await initializeTransaction({
      email: parsed.data.buyer_email,
      amount_cents: total_cents,
      reference,
      callback_url: callbackUrl,
      currency: ev.currency.toUpperCase() === "ZAR" ? "ZAR" : "ZAR",
      metadata: {
        order_id: order.id,
        event_id: ev.id,
        event_slug: ev.slug,
        qty: parsed.data.qty,
        custom_fields: [
          { display_name: "Event", variable_name: "event", value: ev.title },
          { display_name: "Guests", variable_name: "qty", value: String(parsed.data.qty) },
        ],
      },
      ...(splitCode
        ? { split_code: splitCode }
        : subaccount
          ? {
              subaccount,
              transaction_charge: fee.dev_fee_cents,
              bearer: "account",
            }
          : {}),
    });

    return NextResponse.redirect(init.authorization_url, 303);
  } catch (err) {
    console.error("paystack init failed", err);
    return NextResponse.redirect(`${home}?error=server#tickets`, 303);
  }
}
