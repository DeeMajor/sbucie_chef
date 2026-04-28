import { redirect } from "next/navigation";
import { isAdmin, clearAdminCookie } from "@/lib/admin-auth";
import { supabaseAdmin, getEventBySlug, getInventory } from "@/lib/supabase";
import { formatZAR, formatEventDate } from "@/lib/format";
import { fulfilOrder } from "@/lib/fulfil";

const EVENT_SLUG = process.env.NEXT_PUBLIC_EVENT_SLUG ?? "bloom-evolve";

export const dynamic = "force-dynamic";

type OrderRow = {
  id: string;
  buyer_name: string;
  buyer_email: string;
  buyer_phone: string | null;
  qty: number;
  total_cents: number;
  dev_fee_cents: number;
  client_net_cents: number;
  status: string;
  created_at: string;
  paid_at: string | null;
  paystack_reference: string | null;
};

type PayoutRow = {
  id: string;
  amount_cents: number;
  method: string;
  reference: string | null;
  note: string | null;
  paid_at: string;
};

export default async function AdminDashboard() {
  if (!(await isAdmin())) redirect("/admin/login");

  const ev = await getEventBySlug(EVENT_SLUG);
  if (!ev) redirect("/");

  const inv = await getInventory(EVENT_SLUG);
  const sb = supabaseAdmin();

  const [ordersRes, paidTotalsRes, pendingRes, checkinAggRes, payoutsRes] = await Promise.all([
    sb
      .from("orders")
      .select(
        "id, buyer_name, buyer_email, buyer_phone, qty, total_cents, dev_fee_cents, client_net_cents, status, created_at, paid_at, paystack_reference",
      )
      .eq("event_id", ev.id)
      .order("created_at", { ascending: false })
      .limit(50),
    sb
      .from("orders")
      .select("total_cents, dev_fee_cents, client_net_cents")
      .eq("event_id", ev.id)
      .eq("status", "paid"),
    sb
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("event_id", ev.id)
      .eq("status", "pending"),
    sb
      .from("tickets")
      .select("id", { count: "exact", head: true })
      .eq("event_id", ev.id)
      .not("used_at", "is", null),
    sb
      .from("payouts")
      .select("id, amount_cents, method, reference, note, paid_at")
      .eq("event_id", ev.id)
      .order("paid_at", { ascending: false })
      .limit(20),
  ]);

  const orders: OrderRow[] = (ordersRes.data as OrderRow[]) ?? [];
  const paid = (paidTotalsRes.data ?? []) as Array<{
    total_cents: number;
    dev_fee_cents: number;
    client_net_cents: number;
  }>;
  const grossRevenue = paid.reduce((s, r) => s + (r.total_cents ?? 0), 0);
  const devFeeAccrued = paid.reduce((s, r) => s + (r.dev_fee_cents ?? 0), 0);
  const clientNetAccrued = paid.reduce((s, r) => s + (r.client_net_cents ?? 0), 0);

  const payouts: PayoutRow[] = (payoutsRes.data as PayoutRow[]) ?? [];
  const paidOutToClient = payouts.reduce((s, p) => s + p.amount_cents, 0);
  const clientOutstanding = Math.max(0, clientNetAccrued - paidOutToClient);

  const pendingCount = pendingRes.count ?? 0;
  const checkedIn = checkinAggRes.count ?? 0;
  const sold = inv?.sold ?? 0;
  const remaining = inv?.remaining ?? ev.capacity;
  const feePct = (ev.dev_fee_bps / 100).toFixed(ev.dev_fee_bps % 100 === 0 ? 0 : 2);

  async function signOut() {
    "use server";
    await clearAdminCookie();
    redirect("/admin/login");
  }

  async function recordPayout(formData: FormData) {
    "use server";
    if (!(await isAdmin())) redirect("/admin/login");
    const amount_zar = Number(formData.get("amount_zar"));
    const method = String(formData.get("method") ?? "eft").trim() || "eft";
    const reference = String(formData.get("reference") ?? "").trim() || null;
    const note = String(formData.get("note") ?? "").trim() || null;
    if (!Number.isFinite(amount_zar) || amount_zar <= 0) return;

    const ev2 = await getEventBySlug(EVENT_SLUG);
    if (!ev2) return;
    const sb2 = supabaseAdmin();
    await sb2.from("payouts").insert({
      event_id: ev2.id,
      amount_cents: Math.round(amount_zar * 100),
      method,
      reference,
      note,
    });
    redirect("/admin");
  }

  async function markOrderPaid(formData: FormData) {
    "use server";
    if (!(await isAdmin())) redirect("/admin/login");
    const reference = String(formData.get("reference") ?? "").trim();
    if (!reference) return;
    try {
      await fulfilOrder(reference, new Date().toISOString());
    } catch (e) {
      console.error("[admin] markOrderPaid failed", e);
    }
    redirect("/admin");
  }

  return (
    <main className="min-h-screen bg-cream-deep">
      <header className="bg-white border-b border-rose/10">
        <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
          <div>
            <p className="text-rose-deep text-xs tracking-[0.3em] uppercase">Admin</p>
            <h1 className="font-display text-2xl text-ink">{ev.title}</h1>
            <p className="text-muted text-xs mt-1">
              {formatEventDate(ev.starts_at)} · {ev.venue} · Dev fee {feePct}%
            </p>
          </div>
          <form action={signOut}>
            <button className="text-muted text-sm hover:text-rose-deep">Sign out</button>
          </form>
        </div>
      </header>

      <section className="max-w-6xl mx-auto px-6 py-8 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label="Gross revenue (paid)" value={formatZAR(grossRevenue)} />
        <Stat
          label={`Dev fee (${feePct}%)`}
          value={formatZAR(devFeeAccrued)}
          sub="paid to platform on sale"
        />
        <Stat
          label="Client net accrued"
          value={formatZAR(clientNetAccrued)}
          sub={`${formatZAR(paidOutToClient)} paid out`}
        />
        <Stat
          label="Owed to client"
          value={formatZAR(clientOutstanding)}
          sub={clientOutstanding > 0 ? "ready to settle" : "all clear"}
          highlight={clientOutstanding > 0}
        />
      </section>

      <section className="max-w-6xl mx-auto px-6 grid grid-cols-2 lg:grid-cols-4 gap-4 -mt-2 pb-8">
        <Stat label="Tickets sold" value={`${sold} / ${ev.capacity}`} sub={`${remaining} remaining`} />
        <Stat label="Pending orders" value={String(pendingCount)} />
        <Stat label="Checked in" value={String(checkedIn)} sub={`of ${sold}`} />
      </section>

      <section className="max-w-6xl mx-auto px-6 pb-12 grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-rose/10 p-6">
          <h2 className="font-display text-xl text-ink mb-4">Record client payout</h2>
          <form action={recordPayout} className="space-y-3">
            <FormField label="Amount (ZAR)" name="amount_zar" type="number" step="0.01" min="0" required />
            <FormField label="Method" name="method" type="text" placeholder="eft, cash, stripe transfer" defaultValue="eft" />
            <FormField label="Reference" name="reference" type="text" placeholder="bank txn ref / Stripe ID" />
            <FormField label="Note" name="note" type="text" placeholder="optional" />
            <button
              type="submit"
              className="w-full rounded-full bg-rose-deep py-3 text-white font-medium hover:bg-rose"
            >
              Log payout
            </button>
          </form>
        </div>

        <div className="bg-white rounded-2xl border border-rose/10 p-6">
          <h2 className="font-display text-xl text-ink mb-4">Recent payouts</h2>
          {payouts.length === 0 ? (
            <p className="text-muted text-sm">No payouts recorded yet.</p>
          ) : (
            <ul className="divide-y divide-rose/5 text-sm">
              {payouts.map((p) => (
                <li key={p.id} className="py-3 flex items-start justify-between gap-4">
                  <div>
                    <p className="font-medium text-ink">{formatZAR(p.amount_cents)}</p>
                    <p className="text-muted text-xs">
                      {new Date(p.paid_at).toLocaleString("en-ZA", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}{" "}
                      · {p.method}
                      {p.reference ? ` · ${p.reference}` : ""}
                    </p>
                    {p.note ? <p className="text-muted text-xs mt-1">{p.note}</p> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 pb-16">
        <h2 className="font-display text-xl text-ink mb-4">Recent orders</h2>
        <div className="bg-white rounded-2xl border border-rose/10 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-cream/50 text-muted uppercase tracking-wider text-[11px]">
              <tr>
                <Th>Date</Th>
                <Th>Buyer</Th>
                <Th>Email</Th>
                <Th className="text-right">Qty</Th>
                <Th className="text-right">Gross</Th>
                <Th className="text-right">Dev fee</Th>
                <Th className="text-right">Client net</Th>
                <Th>Status</Th>
                <Th>{""}</Th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-muted">
                    No orders yet.
                  </td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id} className="border-t border-rose/5">
                    <Td>
                      {new Date(o.paid_at ?? o.created_at).toLocaleString("en-ZA", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </Td>
                    <Td className="font-medium">{o.buyer_name}</Td>
                    <Td className="text-muted">{o.buyer_email}</Td>
                    <Td className="text-right">{o.qty}</Td>
                    <Td className="text-right">{formatZAR(o.total_cents)}</Td>
                    <Td className="text-right text-rose-deep">{formatZAR(o.dev_fee_cents)}</Td>
                    <Td className="text-right">{formatZAR(o.client_net_cents)}</Td>
                    <Td>
                      <StatusPill status={o.status} />
                    </Td>
                    <Td className="text-right">
                      {o.status !== "paid" && o.paystack_reference ? (
                        <form action={markOrderPaid} className="inline">
                          <input type="hidden" name="reference" value={o.paystack_reference} />
                          <button
                            type="submit"
                            className="rounded-full bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1 text-[10px] tracking-[0.18em] uppercase"
                            title="Issue tickets + send email"
                          >
                            Mark paid
                          </button>
                        </form>
                      ) : null}
                    </Td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

function Stat({
  label,
  value,
  sub,
  highlight,
}: {
  label: string;
  value: string;
  sub?: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-5 ${
        highlight ? "bg-rose-deep text-white border-rose-deep" : "bg-white border-rose/10"
      }`}
    >
      <p
        className={`text-[10px] tracking-[0.25em] uppercase ${
          highlight ? "text-white/70" : "text-rose-deep"
        }`}
      >
        {label}
      </p>
      <p className={`mt-2 font-display text-3xl ${highlight ? "text-white" : "text-ink"}`}>{value}</p>
      {sub ? (
        <p className={`text-xs mt-1 ${highlight ? "text-white/80" : "text-muted"}`}>{sub}</p>
      ) : null}
    </div>
  );
}

function FormField(props: {
  label: string;
  name: string;
  type: string;
  step?: string;
  min?: string;
  placeholder?: string;
  defaultValue?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="block text-[11px] tracking-[0.2em] uppercase text-rose-deep mb-1.5">
        {props.label}
      </label>
      <input
        name={props.name}
        type={props.type}
        step={props.step}
        min={props.min}
        placeholder={props.placeholder}
        defaultValue={props.defaultValue}
        required={props.required}
        className="w-full rounded-xl border border-rose/20 bg-cream/50 px-4 py-2.5 text-ink focus:border-rose-deep focus:ring-2 focus:ring-rose-deep/20 outline-none"
      />
    </div>
  );
}

function Th({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <th className={`px-4 py-3 text-left ${className}`}>{children}</th>;
}
function Td({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <td className={`px-4 py-3 ${className}`}>{children}</td>;
}

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    paid: "bg-emerald-100 text-emerald-800",
    pending: "bg-amber-100 text-amber-800",
    failed: "bg-red-100 text-red-800",
    refunded: "bg-slate-200 text-slate-700",
  };
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-medium ${
        map[status] ?? "bg-slate-100 text-slate-700"
      }`}
    >
      {status}
    </span>
  );
}
