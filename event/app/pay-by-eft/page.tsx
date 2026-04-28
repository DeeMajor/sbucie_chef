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
  const contact = process.env.EFT_NOTE_EMAIL ?? "chef_sbucie@icloud.com";
  // Buyer-facing reference: "Bloom <FirstName>" — easy to type at the bank.
  // Server-side we still match orders by gateway_reference, so any minor
  // typing variation by the buyer is not a hard match — admin reconciles on POP.
  const firstName = (order.buyer_name ?? "").trim().split(/\s+/)[0] ?? "";
  const ourRef = firstName ? `${prefix} ${firstName}` : prefix;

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
              Email your proof of payment to{" "}
              <a className="text-rose-deep underline underline-offset-4" href={`mailto:${contact}?subject=Bloom%20%26%20Evolve%20payment%20${ourRef}`}>
                {contact}
              </a>{" "}
              with reference <span className="font-mono">{ourRef}</span> in the subject. Tickets
              are sent to <span className="text-ink font-medium">{order.buyer_email}</span> within
              one business day of confirming payment.
            </p>
          </div>

          {isPaid ? (
            <p className="mt-8 text-center text-emerald-700 font-medium">
              ✓ Payment received — check your inbox for tickets.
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
