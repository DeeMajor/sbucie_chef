"use client";

import { useState } from "react";
import { formatZAR } from "@/lib/format";
import { applyBulkDiscount, BULK_DISCOUNT_CENTS, BULK_MIN_QTY } from "@/lib/discount";

type Props = { priceCents: number; max: number };

export function CheckoutForm({ priceCents, max }: Props) {
  const [qty, setQty] = useState(1);
  const totals = applyBulkDiscount(priceCents, qty);

  return (
    <form
      action="/bloom-evolve/api/checkout"
      method="post"
      className="rounded-3xl bg-white shadow-xl border border-rose/10 p-8 sm:p-10 space-y-5"
    >
      <Field label="Buyer name" name="buyer_name" type="text" required autoComplete="name" />
      <Field label="Email" name="buyer_email" type="email" required autoComplete="email" />
      <Field label="Phone (optional)" name="buyer_phone" type="tel" autoComplete="tel" />

      <div>
        <label className="block text-xs tracking-[0.2em] uppercase text-rose-deep mb-2">
          Number of guests
        </label>
        <select
          name="qty"
          value={qty}
          onChange={(e) => setQty(Number(e.target.value))}
          className="w-full rounded-xl border border-rose/20 bg-cream px-4 py-3 text-ink focus:border-rose-deep focus:ring-2 focus:ring-rose-deep/20 outline-none"
        >
          {Array.from({ length: max }).map((_, i) => (
            <option key={i + 1} value={i + 1}>
              {i + 1}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-3 pt-2">
        <p className="text-xs tracking-[0.2em] uppercase text-rose-deep">Attendee names</p>
        {Array.from({ length: qty }).map((_, i) => (
          <input
            key={i}
            name="attendee_names"
            type="text"
            required
            placeholder={i === 0 ? "Guest 1 (the buyer, if attending)" : `Guest ${i + 1}`}
            className="w-full rounded-xl border border-rose/20 bg-cream px-4 py-3 text-ink focus:border-rose-deep focus:ring-2 focus:ring-rose-deep/20 outline-none"
          />
        ))}
        <p className="text-[11px] text-muted">Each guest gets their own QR ticket personalised with this name.</p>
      </div>

      {totals.applies ? (
        <div className="rounded-xl bg-cream/70 border border-gold/30 px-4 py-3 text-sm space-y-1">
          <div className="flex justify-between text-ink/70">
            <span>{qty} × {formatZAR(priceCents)}</span>
            <span>{formatZAR(totals.subtotal_cents)}</span>
          </div>
          <div className="flex justify-between text-rose-deep">
            <span>Bulk discount (2+)</span>
            <span>− {formatZAR(totals.discount_cents)}</span>
          </div>
          <div className="flex justify-between font-display text-ink text-base pt-1 border-t border-gold/20">
            <span>Total</span>
            <span>{formatZAR(totals.total_cents)}</span>
          </div>
        </div>
      ) : qty === 1 && BULK_MIN_QTY === 2 ? (
        <p className="text-xs text-muted text-center">
          Add a second guest to save {formatZAR(BULK_DISCOUNT_CENTS)}.
        </p>
      ) : null}

      <button
        type="submit"
        className="w-full rounded-full bg-rose-deep py-4 text-white font-medium tracking-wide hover:bg-rose transition shadow-lg shadow-rose-deep/20"
      >
        Continue to payment · {formatZAR(totals.total_cents)}
      </button>
      <p className="text-xs text-muted text-center">
        Payment by EFT. Tickets emailed once payment is confirmed.
      </p>
    </form>
  );
}

function Field(props: {
  label: string;
  name: string;
  type: string;
  required?: boolean;
  autoComplete?: string;
}) {
  return (
    <div>
      <label className="block text-xs tracking-[0.2em] uppercase text-rose-deep mb-2">
        {props.label}
      </label>
      <input
        name={props.name}
        type={props.type}
        required={props.required}
        autoComplete={props.autoComplete}
        className="w-full rounded-xl border border-rose/20 bg-cream px-4 py-3 text-ink focus:border-rose-deep focus:ring-2 focus:ring-rose-deep/20 outline-none"
      />
    </div>
  );
}
