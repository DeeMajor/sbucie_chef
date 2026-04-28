import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { buildCheckoutFields, newPaymentId, processUrl } from "@/lib/payfast";
import { getEventBySlug, getInventory, supabaseAdmin } from "@/lib/supabase";
import { resolveBps, splitFee } from "@/lib/fee";
import { applyBulkDiscount } from "@/lib/discount";

const EVENT_SLUG = process.env.NEXT_PUBLIC_EVENT_SLUG ?? "bloom-evolve";

const Schema = z.object({
  buyer_name: z.string().trim().min(2).max(120),
  buyer_email: z.string().trim().toLowerCase().email(),
  buyer_phone: z.string().trim().max(40).optional().or(z.literal("")),
  qty: z.coerce.number().int().min(1).max(10),
  attendee_names: z.array(z.string().trim().min(1).max(80)),
});

function publicOrigin(req: NextRequest): string {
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

  const { total_cents } = applyBulkDiscount(ev.price_cents, parsed.data.qty);
  const fee = splitFee(total_cents, resolveBps(ev.dev_fee_bps));
  const reference = newPaymentId();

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
      gateway_reference: reference,
      status: "pending",
    })
    .select("id")
    .single();
  if (orderErr || !order) {
    console.error("order insert failed", orderErr);
    return NextResponse.redirect(`${home}?error=server#tickets`, 303);
  }

  // Manual EFT: skip gateway — buyer is shown bank details, admin marks paid later.
  if ((process.env.PAYMENT_MODE ?? "payfast").toLowerCase() === "manual_eft") {
    return NextResponse.redirect(
      `${origin}/bloom-evolve/pay-by-eft?ref=${encodeURIComponent(reference)}`,
      303,
    );
  }

  let fields: Record<string, string>;
  try {
    fields = buildCheckoutFields({
      amount_cents: total_cents,
      m_payment_id: reference,
      item_name: ev.title,
      item_description: `${parsed.data.qty} ticket${parsed.data.qty > 1 ? "s" : ""}`,
      buyer_email: parsed.data.buyer_email,
      buyer_name: parsed.data.buyer_name,
      return_url: `${origin}/bloom-evolve/success?ref=${encodeURIComponent(reference)}`,
      cancel_url: `${home}?error=cancelled#tickets`,
      notify_url: `${(process.env.PAYFAST_NOTIFY_URL_BASE ?? origin).replace(/\/$/, "")}/bloom-evolve/api/webhooks/payfast`,
      custom_str1: order.id,
    });
  } catch (err) {
    console.error("payfast build fields failed", err);
    return NextResponse.redirect(`${home}?error=server#tickets`, 303);
  }

  // Render auto-submitting HTML form posting to PayFast.
  const action = processUrl();
  const inputs = Object.entries(fields)
    .map(
      ([k, v]) =>
        `<input type="hidden" name="${escapeHtml(k)}" value="${escapeHtml(v)}" />`,
    )
    .join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Redirecting…</title></head><body style="font-family:system-ui;background:#fbf6ec;color:#3a2820;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;"><form id="pf" method="post" action="${escapeHtml(action)}">${inputs}<noscript><button type="submit">Continue to PayFast</button></noscript></form><p style="opacity:.7">Redirecting to PayFast…</p><script>document.getElementById('pf').submit();</script></body></html>`;

  return new NextResponse(html, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
