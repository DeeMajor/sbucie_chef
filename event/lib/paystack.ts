import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const BASE = "https://api.paystack.co";

function secret(): string {
  const k = process.env.PAYSTACK_SECRET_KEY;
  if (!k) throw new Error("PAYSTACK_SECRET_KEY missing");
  return k;
}

export function newReference(): string {
  // Paystack accepts alphanumerics + '-_=.' (no spaces). Keep ASCII safe.
  return `bloom_${Date.now()}_${randomBytes(6).toString("hex")}`;
}

export type PaystackInitArgs = {
  email: string;
  amount_cents: number;
  reference: string;
  callback_url: string;
  currency?: "ZAR" | "NGN" | "USD" | "GHS" | "KES";
  metadata?: Record<string, unknown>;
  // Multi-account split — set when client has Paystack subaccount.
  // `subaccount` ID OR pre-built `split_code` (preferred for fixed splits).
  subaccount?: string;
  split_code?: string;
  // When using `subaccount`: amount in kobo/cents charged to the platform
  // (i.e. dev fee retained by you). Paystack pays the rest to the subaccount.
  transaction_charge?: number;
  bearer?: "account" | "subaccount";
};

export type PaystackInitResponse = {
  authorization_url: string;
  access_code: string;
  reference: string;
};

export async function initializeTransaction(args: PaystackInitArgs): Promise<PaystackInitResponse> {
  const body: Record<string, unknown> = {
    email: args.email,
    amount: args.amount_cents,
    reference: args.reference,
    callback_url: args.callback_url,
    currency: args.currency ?? "ZAR",
  };
  if (args.metadata) body.metadata = args.metadata;
  if (args.split_code) body.split_code = args.split_code;
  if (args.subaccount) body.subaccount = args.subaccount;
  if (args.transaction_charge !== undefined) body.transaction_charge = args.transaction_charge;
  if (args.bearer) body.bearer = args.bearer;

  const r = await fetch(`${BASE}/transaction/initialize`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${secret()}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const json = (await r.json()) as { status: boolean; message: string; data: PaystackInitResponse };
  if (!r.ok || !json.status) {
    throw new Error(`paystack init failed: ${json.message ?? r.statusText}`);
  }
  return json.data;
}

export type PaystackVerifyResponse = {
  reference: string;
  amount: number; // in kobo/cents
  currency: string;
  status: "success" | "failed" | "abandoned" | "pending";
  paid_at: string | null;
  metadata: Record<string, unknown> | string | null;
  customer: { email: string };
};

export async function verifyTransaction(reference: string): Promise<PaystackVerifyResponse> {
  const r = await fetch(`${BASE}/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { authorization: `Bearer ${secret()}` },
    cache: "no-store",
  });
  const json = (await r.json()) as { status: boolean; message: string; data: PaystackVerifyResponse };
  if (!r.ok || !json.status) {
    throw new Error(`paystack verify failed: ${json.message ?? r.statusText}`);
  }
  return json.data;
}

/**
 * Verify Paystack webhook signature.
 * Header: x-paystack-signature
 * Algo:   HMAC SHA-512 of raw body using secret key
 */
export function verifyWebhookSignature(rawBody: string, header: string | null): boolean {
  if (!header) return false;
  const expected = createHmac("sha512", secret()).update(rawBody).digest("hex");
  if (expected.length !== header.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(header));
}
