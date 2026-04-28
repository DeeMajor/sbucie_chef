import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ ref?: string; reference?: string }> };

export default async function SuccessPage({ searchParams }: Props) {
  const sp = await searchParams;
  const reference = sp.ref ?? sp.reference;
  if (!reference) redirect("/");

  // PayFast has no synchronous verify endpoint; ITN is the source of truth.
  // Poll DB — webhook may fire before or shortly after this page loads.
  const sb = supabaseAdmin();
  const { data: order } = await sb
    .from("orders")
    .select("buyer_email, buyer_name, qty, status")
    .eq("gateway_reference", reference)
    .maybeSingle();

  if (!order) redirect("/");

  if (order.status !== "paid") return <Pending />;

  return (
    <main className="min-h-screen flex items-center justify-center px-6 py-20 bg-cream">
      <div className="max-w-xl text-center">
        <p className="text-rose-deep text-sm tracking-[0.3em] uppercase">Payment received</p>
        <h1 className="mt-4 font-display text-5xl text-ink">You&apos;re in.</h1>
        <p className="mt-6 text-muted text-lg">
          Your {order.qty} ticket{order.qty > 1 ? "s are" : " is"} on the way to{" "}
          <span className="text-ink font-medium">{order.buyer_email}</span>.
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
          PayFast is confirming your payment. Refresh in a moment — this usually clears within
          a minute.
        </p>
        <meta httpEquiv="refresh" content="6" />
      </div>
    </main>
  );
}
