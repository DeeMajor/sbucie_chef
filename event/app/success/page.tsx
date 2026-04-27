import { redirect } from "next/navigation";
import { verifyTransaction } from "@/lib/paystack";
import { supabaseAdmin } from "@/lib/supabase";
import { fulfilOrder } from "@/lib/fulfil";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ reference?: string; trxref?: string }> };

export default async function SuccessPage({ searchParams }: Props) {
  const sp = await searchParams;
  const reference = sp.reference ?? sp.trxref;
  if (!reference) redirect("/");

  let paid = false;
  let paidAt: string | null = null;
  try {
    const tx = await verifyTransaction(reference);
    paid = tx.status === "success";
    paidAt = tx.paid_at;
  } catch (e) {
    console.error("verify failed", e);
  }

  if (!paid) return <Pending />;

  // Fallback: webhook may not have fired (dev w/o tunnel, or transient failure).
  // fulfilOrder is idempotent — no-op if order already paid.
  try {
    await fulfilOrder(reference, paidAt);
  } catch (e) {
    console.error("fulfil fallback failed", e);
  }

  const sb = supabaseAdmin();
  const { data: order } = await sb
    .from("orders")
    .select("buyer_email, buyer_name, qty, status")
    .eq("paystack_reference", reference)
    .maybeSingle();

  return (
    <main className="min-h-screen flex items-center justify-center px-6 py-20 bg-cream">
      <div className="max-w-xl text-center">
        <p className="text-rose-deep text-sm tracking-[0.3em] uppercase">Payment received</p>
        <h1 className="mt-4 font-display text-5xl text-ink">You&apos;re in.</h1>
        <p className="mt-6 text-muted text-lg">
          Your {order?.qty ?? ""} ticket{(order?.qty ?? 1) > 1 ? "s are" : " is"} on the way to{" "}
          <span className="text-ink font-medium">{order?.buyer_email ?? "your inbox"}</span>.
        </p>
        <p className="mt-3 text-muted text-sm">
          Check spam if you don&apos;t see it within a few minutes.
        </p>
        <p className="mt-12 font-script text-3xl text-rose-deep">See you on 9 May.</p>
      </div>
    </main>
  );
}

function Pending() {
  return (
    <main className="min-h-screen flex items-center justify-center px-6 py-20 bg-cream">
      <div className="max-w-xl text-center">
        <h1 className="font-display text-4xl text-ink">Processing payment…</h1>
        <p className="mt-4 text-muted">
          We&apos;re confirming with Paystack. Refresh in a moment.
        </p>
      </div>
    </main>
  );
}
