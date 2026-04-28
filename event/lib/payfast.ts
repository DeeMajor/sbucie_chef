import { createHash, randomBytes } from "node:crypto";

/**
 * PayFast integration (ZAR).
 * Docs: https://developers.payfast.co.za/documentation/
 *
 * Flow:
 *  1. Build form fields (incl. signature) → POST to PayFast process URL
 *     (we render an auto-submit HTML form to do the redirect).
 *  2. PayFast redirects buyer back to return_url on success.
 *  3. PayFast POSTs ITN to notify_url — this is the source of truth for fulfilment.
 *
 * ITN validation = sig check + post-back to PayFast validate URL + amount match.
 */

export const PROCESS_URL_LIVE = "https://www.payfast.co.za/eng/process";
export const PROCESS_URL_SANDBOX = "https://sandbox.payfast.co.za/eng/process";
export const VALIDATE_URL_LIVE = "https://www.payfast.co.za/eng/query/validate";
export const VALIDATE_URL_SANDBOX = "https://sandbox.payfast.co.za/eng/query/validate";

// Sandbox uses fixed test creds when PAYFAST_SANDBOX=true and live creds blank.
const SANDBOX_MERCHANT_ID = "10040012";
const SANDBOX_MERCHANT_KEY = "6uzyr3x5ob01p";

export function isSandbox(): boolean {
  return (process.env.PAYFAST_SANDBOX ?? "true").toLowerCase() === "true";
}

export function processUrl(): string {
  return isSandbox() ? PROCESS_URL_SANDBOX : PROCESS_URL_LIVE;
}

export function validateUrl(): string {
  return isSandbox() ? VALIDATE_URL_SANDBOX : VALIDATE_URL_LIVE;
}

export function merchantId(): string {
  const v = process.env.PAYFAST_MERCHANT_ID?.trim();
  if (v) return v;
  if (isSandbox()) return SANDBOX_MERCHANT_ID;
  throw new Error("PAYFAST_MERCHANT_ID missing");
}

export function merchantKey(): string {
  const v = process.env.PAYFAST_MERCHANT_KEY?.trim();
  if (v) return v;
  if (isSandbox()) return SANDBOX_MERCHANT_KEY;
  throw new Error("PAYFAST_MERCHANT_KEY missing");
}

export function passphrase(): string {
  return process.env.PAYFAST_PASSPHRASE?.trim() ?? "";
}

export function newPaymentId(): string {
  return `bloom_${Date.now()}_${randomBytes(6).toString("hex")}`;
}

/**
 * PayFast signature: MD5 of url-encoded query string built from non-empty
 * fields in PayFast's expected order, with optional passphrase appended.
 *
 * Encoding rules (PayFast = PHP urlencode):
 *  - Spaces become "+"
 *  - All non-alphanum chars (except "-", "_", ".") percent-encoded
 *  - Hex letters in percent codes UPPERCASE
 */
const SIG_FIELD_ORDER: readonly string[] = [
  "merchant_id",
  "merchant_key",
  "return_url",
  "cancel_url",
  "notify_url",
  "name_first",
  "name_last",
  "email_address",
  "cell_number",
  "m_payment_id",
  "amount",
  "item_name",
  "item_description",
  "custom_int1",
  "custom_int2",
  "custom_int3",
  "custom_int4",
  "custom_int5",
  "custom_str1",
  "custom_str2",
  "custom_str3",
  "custom_str4",
  "custom_str5",
  "email_confirmation",
  "confirmation_address",
  "payment_method",
];

function pfEncode(v: string): string {
  return encodeURIComponent(v)
    .replace(/%20/g, "+")
    .replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

export function buildSignature(
  fields: Record<string, string>,
  pass: string = passphrase(),
): string {
  const parts: string[] = [];
  for (const key of SIG_FIELD_ORDER) {
    const v = fields[key];
    if (v === undefined || v === null || v === "") continue;
    parts.push(`${key}=${pfEncode(String(v).trim())}`);
  }
  let qs = parts.join("&");
  if (pass) qs += `&passphrase=${pfEncode(pass)}`;
  return createHash("md5").update(qs).digest("hex");
}

/**
 * Verify ITN signature: build sig from POSTed fields (excluding `signature`),
 * compare to PayFast's `signature` field. ITN sig uses same algorithm.
 */
export function verifyItnSignature(fields: Record<string, string>): boolean {
  const incoming = fields.signature?.toLowerCase();
  if (!incoming) return false;
  // For ITN, PayFast docs: build sig from received fields in the order they
  // were received, NOT the spec order. We replicate by iterating insertion
  // order of the parsed body (callers should pass an ordered map).
  const parts: string[] = [];
  for (const [k, v] of Object.entries(fields)) {
    if (k === "signature") continue;
    if (v === undefined || v === null || v === "") continue;
    parts.push(`${k}=${pfEncode(String(v).trim())}`);
  }
  let qs = parts.join("&");
  const pass = passphrase();
  if (pass) qs += `&passphrase=${pfEncode(pass)}`;
  const expected = createHash("md5").update(qs).digest("hex");
  return expected === incoming;
}

/**
 * Post ITN data back to PayFast's validate endpoint.
 * Expect plain "VALID" response when authentic.
 */
export async function postBackValidate(rawBody: string): Promise<boolean> {
  const r = await fetch(validateUrl(), {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: rawBody,
  });
  const text = (await r.text()).trim();
  return text === "VALID";
}

export type PayFastInitArgs = {
  amount_cents: number;
  m_payment_id: string;
  item_name: string;
  item_description?: string;
  buyer_email: string;
  buyer_name: string;
  return_url: string;
  cancel_url: string;
  notify_url: string;
  custom_str1?: string;
};

export type PayFastFormFields = Record<string, string>;

/**
 * Build all form fields (incl. signature) for redirect to PayFast process URL.
 * Caller renders an auto-submitting HTML form posting to processUrl().
 */
export function buildCheckoutFields(args: PayFastInitArgs): PayFastFormFields {
  const [first, ...rest] = args.buyer_name.trim().split(/\s+/);
  const last = rest.join(" ");

  const fields: PayFastFormFields = {
    merchant_id: merchantId(),
    merchant_key: merchantKey(),
    return_url: args.return_url,
    cancel_url: args.cancel_url,
    notify_url: args.notify_url,
    name_first: first ?? "",
    name_last: last,
    email_address: args.buyer_email,
    m_payment_id: args.m_payment_id,
    amount: (args.amount_cents / 100).toFixed(2),
    item_name: args.item_name,
  };
  if (args.item_description) fields.item_description = args.item_description;
  if (args.custom_str1) fields.custom_str1 = args.custom_str1;

  fields.signature = buildSignature(fields);
  return fields;
}
