# Dev test — step by step

## 1. Supabase (5 min, free)

1. https://supabase.com → sign up → New project (name `bloom-evolve-dev`)
2. Wait ~2 min for provisioning
3. **SQL Editor** → New query → paste contents of `event/supabase/schema.sql` → Run
4. Set a test price (R10 below):
   ```sql
   update events set price_cents = 1000 where slug = 'bloom-evolve';
   ```
5. **Project Settings → API** → copy:
   - `Project URL` (no trailing path) → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` / `publishable` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` / `secret` key (Reveal) → `SUPABASE_SERVICE_ROLE_KEY`

## 2. Paystack TEST mode (5 min)

1. https://dashboard.paystack.com/#/signup → sign up (no business KYC needed for test)
2. **Top-right toggle: "Test mode" ON** (must be on the test side)
3. Left sidebar → **Settings** → **API Keys & Webhooks**
4. Copy:
   - **Test Public Key** (`pk_test_...`) → `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`
   - **Test Secret Key** (`sk_test_...`) → `PAYSTACK_SECRET_KEY`

## 3. Paystack webhook (test mode)

Paystack does NOT have a Stripe-CLI-style local forwarder. Two options:

**A. Use webhook.site or `localtunnel` to expose localhost:**
```bash
# install localtunnel one-off
npx localtunnel --port 3000
# prints something like https://wild-cat-12.loca.lt
```
Take that URL → in Paystack dashboard **Settings → API Keys & Webhooks → Test mode**, set Webhook URL:
```
https://wild-cat-12.loca.lt/bloom-evolve/api/webhooks/paystack
```

**B. Skip the webhook in dev — verify by reference instead.**
The success page already calls `verifyTransaction(reference)` against Paystack and marks order paid manually if needed. For full E2E (ticket emails), webhook is required.

The webhook signature uses your `PAYSTACK_SECRET_KEY` — no extra `whsec_` env needed.

## 4. Resend (optional in dev)

Skip for first run. Webhook saves ticket without email if `RESEND_API_KEY` empty.

To enable:
1. https://resend.com → sign up
2. **API Keys** → create → copy `re_...` → `RESEND_API_KEY`
3. Use default `onboarding@resend.dev` sender — no domain verification, only delivers to the email you signed up with.

## 5. Run

```bash
cd event
npm run dev
```

- Landing: http://localhost:3000/bloom-evolve
- Admin login: http://localhost:3000/bloom-evolve/admin/login (passcode `admin123`)
- Door scanner: http://localhost:3000/bloom-evolve/scan (passcode `letmein`)

## 6. Test a purchase

1. Open http://localhost:3000/bloom-evolve → "Reserve your seat"
2. Fill form, qty = 2, two attendee names → Continue
3. Paystack checkout opens → use test card:
   - Card: `4084 0840 8408 4081`
   - CVV: `408`
   - Expiry: any future date
   - PIN (if asked): `0000`
   - OTP: `123456`
4. Redirected to success page; ticket rows appear in Supabase `tickets` table
5. View one: `http://localhost:3000/bloom-evolve/tickets/<qr_token>`
6. Open `/bloom-evolve/scan` on a phone, scan QR → green banner
7. `/bloom-evolve/admin` → R20 gross, R3 dev fee, R17 client net

## Test cards (https://paystack.com/docs/payments/test-payments)

| Card | Result |
|---|---|
| 4084 0840 8408 4081 | success |
| 5060 6666 6666 6666 666 | success (verve) |
| 5060 6666 6666 6666 668 | declined |
| 4084 0840 8408 4040 | declined (insufficient) |
