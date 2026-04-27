import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Schema = z.object({
  token: z.string().min(8).max(64),
  passcode: z.string().min(1),
  staff: z.string().trim().max(60).optional(),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = Schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, reason: "bad_request" }, { status: 400 });
  }

  const expected = process.env.SCANNER_PASSCODE;
  if (!expected || parsed.data.passcode !== expected) {
    return NextResponse.json({ ok: false, reason: "unauthorized" }, { status: 401 });
  }

  const sb = supabaseAdmin();
  const { data: ticket, error } = await sb
    .from("tickets")
    .select("id, used_at, attendee_name, orders(buyer_name)")
    .eq("qr_token", parsed.data.token)
    .maybeSingle();
  if (error) {
    console.error(error);
    return NextResponse.json({ ok: false, reason: "server_error" }, { status: 500 });
  }
  if (!ticket) {
    return NextResponse.json({ ok: false, reason: "not_found" }, { status: 404 });
  }

  const order = ticket.orders as unknown as { buyer_name: string } | null;
  const name = ticket.attendee_name ?? order?.buyer_name ?? "Guest";

  if (ticket.used_at) {
    return NextResponse.json({
      ok: false,
      reason: "already_used",
      name,
      used_at: ticket.used_at,
    });
  }

  const { error: updErr } = await sb
    .from("tickets")
    .update({
      used_at: new Date().toISOString(),
      used_by: parsed.data.staff ?? null,
    })
    .eq("id", ticket.id)
    .is("used_at", null);
  if (updErr) {
    console.error(updErr);
    return NextResponse.json({ ok: false, reason: "server_error" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, name });
}
