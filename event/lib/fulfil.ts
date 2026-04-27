import { supabaseAdmin } from "@/lib/supabase";
import { newQrToken, qrPngBuffer } from "@/lib/qr";
import { sendTicketEmail } from "@/lib/email";
import { formatEventDate } from "@/lib/format";

/**
 * Issue tickets + send email for a paid order.
 * Idempotent on ticket issuance (status='paid' guard).
 * Email retried on every call until email_sent_at is set.
 * Called from both Paystack webhook AND success page fallback.
 */
export async function fulfilOrder(reference: string, paidAt?: string | null): Promise<void> {
  const sb = supabaseAdmin();

  const { data: order, error: orderErr } = await sb
    .from("orders")
    .select("id, event_id, status, qty, buyer_email, buyer_name, attendee_names, email_sent_at")
    .eq("paystack_reference", reference)
    .single();
  if (orderErr || !order) throw orderErr ?? new Error("order not found for reference");

  const { data: ev, error: evErr } = await sb
    .from("events")
    .select("id, title, starts_at, ends_at, venue")
    .eq("id", order.event_id)
    .single();
  if (evErr || !ev) throw evErr ?? new Error("event not found");

  // Step 1: issue tickets if not already
  if (order.status !== "paid") {
    const names: string[] = Array.isArray(order.attendee_names)
      ? (order.attendee_names as string[])
      : [];
    const tickets = Array.from({ length: order.qty }).map((_, i) => ({
      order_id: order.id,
      event_id: order.event_id,
      qr_token: newQrToken(),
      attendee_name: names[i] ?? null,
    }));
    const { error: tixErr } = await sb.from("tickets").insert(tickets);
    if (tixErr) throw tixErr;

    await sb
      .from("orders")
      .update({
        status: "paid",
        paid_at: paidAt ?? new Date().toISOString(),
      })
      .eq("id", order.id);
    console.info(`[fulfil] tickets issued for order ${order.id} (${order.qty} qty)`);
  } else {
    console.info(`[fulfil] order ${order.id} already paid — skipping ticket issuance`);
  }

  // Step 2: send email if not already sent (always retry until success)
  if (order.email_sent_at) {
    console.info(`[fulfil] email already sent at ${order.email_sent_at} — skipping`);
    return;
  }

  if (!process.env.RESEND_API_KEY) {
    console.warn("[fulfil] RESEND_API_KEY not set — skipping email");
    return;
  }

  // Fetch all tickets for this order so we can build QR images
  const { data: tickets, error: tixFetchErr } = await sb
    .from("tickets")
    .select("qr_token, attendee_name")
    .eq("order_id", order.id);
  if (tixFetchErr || !tickets) throw tixFetchErr ?? new Error("ticket fetch failed");

  const ticketsWithQr = await Promise.all(
    tickets.map(async (t) => ({
      qrToken: t.qr_token,
      attendeeName: t.attendee_name,
      qrPng: await qrPngBuffer(t.qr_token),
    })),
  );

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  console.info(
    `[fulfil] sending ticket email to ${order.buyer_email} (from=${process.env.RESEND_FROM}, ${ticketsWithQr.length} tickets)`,
  );

  try {
    await sendTicketEmail({
      to: order.buyer_email,
      buyerName: order.buyer_name,
      eventTitle: ev.title,
      eventDate: formatEventDate(ev.starts_at),
      eventVenue: ev.venue ?? "",
      tickets: ticketsWithQr,
      ticketUrl: (token) => `${siteUrl}/bloom-evolve/tickets/${token}`,
    });
    await sb
      .from("orders")
      .update({ email_sent_at: new Date().toISOString() })
      .eq("id", order.id);
    console.info(`[fulfil] email sent OK for order ${order.id}`);
  } catch (e) {
    console.error(`[fulfil] email send FAILED for order ${order.id}:`, e);
  }
}
