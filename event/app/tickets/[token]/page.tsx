import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase";
import { qrPngDataUrl } from "@/lib/qr";
import { formatEventDate, formatEventTimeRange } from "@/lib/format";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }> };

export default async function TicketPage({ params }: Props) {
  const { token } = await params;
  const sb = supabaseAdmin();
  const { data, error } = await sb
    .from("tickets")
    .select("qr_token, attendee_name, used_at, events(title, starts_at, ends_at, venue), orders(buyer_name)")
    .eq("qr_token", token)
    .maybeSingle();
  if (error) throw error;
  if (!data) notFound();

  const ev = data.events as unknown as {
    title: string;
    starts_at: string;
    ends_at: string | null;
    venue: string | null;
  };
  const order = data.orders as unknown as { buyer_name: string };
  const qrUrl = await qrPngDataUrl(data.qr_token);

  return (
    <main className="min-h-screen flex items-center justify-center px-6 py-12 bg-cream">
      <div className="w-full max-w-md rounded-3xl bg-white shadow-xl border border-rose/10 p-8 text-center">
        <p className="text-rose-deep text-xs tracking-[0.3em] uppercase">{ev.title}</p>
        <h1 className="mt-2 font-display text-3xl text-ink">
          {data.attendee_name ?? order.buyer_name}
        </h1>
        <p className="mt-4 text-muted text-sm">
          {formatEventDate(ev.starts_at)} · {formatEventTimeRange(ev.starts_at, ev.ends_at)}
        </p>
        <p className="text-muted text-sm">{ev.venue}</p>
        <div className="mt-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qrUrl} alt="QR ticket" className="mx-auto rounded-xl" width={256} height={256} />
        </div>
        {data.used_at ? (
          <p className="mt-6 text-rose-deep font-medium">
            ✓ Checked in {new Date(data.used_at).toLocaleString("en-ZA")}
          </p>
        ) : (
          <p className="mt-6 text-muted text-sm">Show this code at door check-in.</p>
        )}
      </div>
    </main>
  );
}
