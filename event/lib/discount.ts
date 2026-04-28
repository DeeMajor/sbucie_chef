/**
 * Bulk discount: flat R200 off the order total when buying 2+ tickets.
 * Single source of truth — used by checkout route + form preview.
 */
export const BULK_DISCOUNT_CENTS = 20_000; // R200
export const BULK_MIN_QTY = 2;

export type DiscountedTotal = {
  subtotal_cents: number;
  discount_cents: number;
  total_cents: number;
  applies: boolean;
};

export function applyBulkDiscount(priceCents: number, qty: number): DiscountedTotal {
  const subtotal_cents = priceCents * qty;
  const applies = qty >= BULK_MIN_QTY;
  const discount_cents = applies ? BULK_DISCOUNT_CENTS : 0;
  const total_cents = Math.max(0, subtotal_cents - discount_cents);
  return { subtotal_cents, discount_cents, total_cents, applies };
}
