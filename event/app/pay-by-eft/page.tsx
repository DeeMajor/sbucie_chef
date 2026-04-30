import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase";
import { formatZAR } from "@/lib/format";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ ref?: string }> };

export default async function PayByEft({ searchParams }: Props) {
  const { ref } = await searchParams;
  if (!ref) redirect("/");

  const sb = supabaseAdmin();
  const { data: order } = await sb
    .from("orders")
    .select("buyer_email, buyer_name, qty, total_cents, gateway_reference, status")
    .eq("gateway_reference", ref)
    .maybeSingle();

  if (!order) redirect("/");

  const bank = process.env.EFT_BANK_NAME ?? "—";
  const accountName = process.env.EFT_ACCOUNT_NAME ?? "Chef Sbucie Hospitality";
  const accountNumber = process.env.EFT_ACCOUNT_NUMBER ?? "—";
  const branch = process.env.EFT_BRANCH_CODE ?? "—";
  const prefix = process.env.EFT_REFERENCE_PREFIX ?? "Bloom";
  // Buyer-facing reference: "Bloom <FirstName>" — easy to type at the bank.
  // Server-side we still match orders by gateway_reference, so any minor
  // typing variation by the buyer is not a hard match — admin reconciles on POP.
  const firstName = (order.buyer_name ?? "").trim().split(/\s+/)[0] ?? "";
  const ourRef = firstName ? `${prefix} ${firstName}` : prefix;

  // WhatsApp contact for proof of payment + ticket delivery.
  const waNumber = process.env.WHATSAPP_NUMBER ?? "27763041393"; // E.164 no +
  const waDisplay = "076 304 1393";
  const waMessage = `Hi, I've made payment for Bloom & Evolve. Reference: ${ourRef}. Proof of payment attached.`;
  const waLink = `https://wa.me/${waNumber}?text=${encodeURIComponent(waMessage)}`;

  const isPaid = order.status === "paid";

  return (
    <main className="min-h-screen bg-cream py-16 px-6 sm:py-24 sm:px-12">
      <div className="mx-auto max-w-2xl">
        <div className="text-center mb-12">
          <p className="text-rose-deep text-[10px] tracking-[0.45em] uppercase font-medium mb-4">
            Reservation pending
          </p>
          <h1 className="font-display text-rose-deep text-4xl sm:text-5xl leading-tight">
            One last step.
          </h1>
          <p className="mt-6 text-ink/70 text-[16px] leading-relaxed max-w-md mx-auto">
            Your seat is held for 48 hours. Complete payment by EFT using the details below.
            Your ticket{(order.qty ?? 1) > 1 ? "s arrive" : " arrives"} once payment is confirmed.
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-rose-soft/40 shadow-[0_30px_60px_-30px_rgba(114,47,55,0.25)] p-6 sm:p-10">
          <Row label="Order amount">
            <span className="font-display text-2xl text-ink">{formatZAR(order.total_cents)}</span>
          </Row>
          <Row label="Reference (use exactly)">
            <code className="font-mono text-sm bg-cream px-3 py-1.5 rounded border border-gold/30 text-ink">
              {ourRef}
            </code>
          </Row>

          <div className="my-6 h-px bg-gold/20" />

          <p className="text-rose-deep text-[10px] tracking-[0.4em] uppercase font-medium mb-4">
            Banking details
          </p>
          <Row label="Bank">{bank}</Row>
          <Row label="Account name">{accountName}</Row>
          <Row label="Account number">
            <code className="font-mono text-sm">{accountNumber}</code>
          </Row>
          <Row label="Branch code">
            <code className="font-mono text-sm">{branch}</code>
          </Row>

          <div className="mt-8 rounded-xl bg-cream-deep/40 border border-gold/20 p-5">
            <p className="text-[12px] tracking-[0.18em] uppercase text-rose-deep font-medium mb-2">
              After payment
            </p>
            <p className="text-ink/70 text-sm leading-relaxed">
              WhatsApp your proof of payment to{" "}
              <a
                className="text-rose-deep underline underline-offset-4"
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
              >
                {waDisplay}
              </a>{" "}
              with reference <span className="font-mono">{ourRef}</span>. Your tickets are sent
              to you on WhatsApp once payment is confirmed.
            </p>
            <a
              href={waLink}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#25D366] hover:bg-[#1eb558] text-white text-sm font-medium px-5 py-2.5 transition"
            >
              <svg
                aria-hidden
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                className="w-4 h-4 fill-current"
              >
                <path d="M20.52 3.48A11.94 11.94 0 0 0 12 0C5.37 0 .04 5.33.04 11.96c0 2.11.55 4.17 1.6 5.99L0 24l6.2-1.62a11.94 11.94 0 0 0 5.8 1.48h.01c6.62 0 11.96-5.33 11.96-11.96 0-3.19-1.24-6.19-3.45-8.42ZM12.01 21.8h-.01a9.86 9.86 0 0 1-5.02-1.37l-.36-.21-3.68.96.98-3.59-.23-.37a9.85 9.85 0 0 1-1.5-5.27c0-5.45 4.43-9.88 9.88-9.88 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.9 6.99c0 5.45-4.43 9.84-9.95 9.84Zm5.42-7.36c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.66.15-.2.3-.76.97-.93 1.16-.17.2-.34.22-.64.07-.3-.15-1.27-.47-2.42-1.49-.9-.8-1.5-1.79-1.67-2.09-.17-.3-.02-.46.13-.61.13-.13.3-.34.45-.5.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.66-1.6-.91-2.19-.24-.58-.49-.5-.66-.51l-.56-.01c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.49 0 1.46 1.06 2.88 1.21 3.08.15.2 2.09 3.18 5.08 4.46.71.3 1.27.49 1.7.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.34Z" />
              </svg>
              Open WhatsApp
            </a>
          </div>

          {isPaid ? (
            <p className="mt-8 text-center text-emerald-700 font-medium">
              ✓ Payment received — tickets coming to you on WhatsApp.
            </p>
          ) : null}
        </div>

        <p className="mt-10 text-center text-ink/55 text-[12px]">
          Reservation expires in 48 hours if payment is not received.
        </p>
      </div>
    </main>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <span className="text-[10px] tracking-[0.32em] uppercase text-ink/55 font-medium shrink-0">
        {label}
      </span>
      <span className="text-right text-ink">{children}</span>
    </div>
  );
}
