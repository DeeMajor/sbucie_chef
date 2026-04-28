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

## 2. PayFast sandbox (zero setup)

PayFast publishes a public sandbox merchant. App defaults to it when `PAYFAST_SANDBOX=true`.

```
PAYFAST_SANDBOX=true
PAYFAST_MERCHANT_ID=10040012
PAYFAST_MERCHANT_KEY=6uzyr3x5ob01p
PAYFAST_PASSPHRASE=Sandisthesplitofthesea
```

No PayFast account needed for sandbox testing.

## 3. PayFast ITN (sandbox)

Sandbox sends ITN POST to your `notify_url`. Two options:

**A. Tunnel localhost so PayFast can reach it:**
```bash
npx localtunnel --port 3000
# https://wild-cat-12.loca.lt
```
Set `NEXT_PUBLIC_SITE_URL=https://wild-cat-12.loca.lt` in `.env.local` so checkout
builds a public `notify_url`. Otherwise PayFast posts to `localhost` and order
stays pending.

**B. Skip ITN — manually mark paid in admin.**
The admin dashboard has a `Mark paid` button per pending order — issues tickets +
sends email idempotently. Fine for dev.

## 4. Resend (optional in dev)

Skip for first run. Order is still saved without email if `RESEND_API_KEY` empty.

To enable:
1. https://resend.com → sign up
2. **API Keys** → create → copy `re_...` → `RESEND_API_KEY`
3. Use default `onboarding@resend.dev` sender — no domain verification.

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
3. PayFast sandbox checkout opens → log in with sandbox buyer account or use the
   "Skip" button on sandbox to simulate success.
4. Redirected to success page; if ITN reachable, ticket rows appear in Supabase
   `tickets` table.
5. View one: `http://localhost:3000/bloom-evolve/tickets/<qr_token>`
6. Open `/bloom-evolve/scan` on a phone, scan QR → green banner
7. `/bloom-evolve/admin` → R20 gross, R3 dev fee, R17 client net

## Sandbox payment

Sandbox UI has a green **"Complete Payment"** button that simulates success.
ITN is fired immediately to `notify_url` — must be publicly reachable.
