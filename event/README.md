# Bloom & Evolve — ticketing subapp

Next.js 16 subapp served at `sbuciechef.net/bloom-evolve`. PayFast (ZAR) + Supabase + Resend (email) + QR check-in.

## One-time setup

### 1. Supabase project (free tier)

1. Create project at https://supabase.com
2. Project Settings → API → copy `Project URL`, `anon key`, `service_role key`
3. SQL Editor → paste `supabase/schema.sql` → Run
4. Update the seeded event row's `price_cents` once price is confirmed:
   ```sql
   update events set price_cents = 75000 where slug = 'bloom-evolve'; -- R750
   ```

### 2. PayFast account (SA, ZAR)

Sandbox (default — works out of the box, no signup):

- `PAYFAST_SANDBOX=true`
- Public sandbox merchant pre-wired: `10040012` / `6uzyr3x5ob01p` / passphrase `Sandisthesplitofthesea`
- Sandbox checkout URL: `https://sandbox.payfast.co.za/eng/process`

Live:

1. Register at https://www.payfast.co.za/registration
2. Settings → Integration → copy `Merchant ID`, `Merchant Key`, set a `Passphrase`
3. Set ITN URL: `https://sbuciechef.net/bloom-evolve/api/webhooks/payfast`
4. In `.env.production`: `PAYFAST_SANDBOX=false` and fill in real creds.

### 3. Resend (email)

1. Sign up at https://resend.com (free 3000/mo)
2. Verify sending domain `sbuciechef.net` (DNS records)
3. Copy API key → `RESEND_API_KEY`

### 4. Local env

```bash
cp .env.example .env.local
# Fill in all values
```

### 5. Production env (on VPS)

```bash
cp /var/www/chefsbucie/event/.env.example /var/www/chefsbucie/event/.env.production
nano /var/www/chefsbucie/event/.env.production
```

Set `NEXT_PUBLIC_SITE_URL=https://sbuciechef.net`.

## Local dev

```bash
npm run dev
# → http://localhost:3000/bloom-evolve
```

PayFast ITN locally (sandbox sends ITN to your `notify_url` — needs public URL):
```bash
npx localtunnel --port 3000
# Set NEXT_PUBLIC_SITE_URL to the tunnel URL so notify_url resolves publicly.
```

If you skip the tunnel: success page polls DB; admin can manually mark paid via dashboard.

## Deploy

```bash
# On VPS as root:
bash /var/www/chefsbucie/deploy.sh -d sbuciechef.net -s
```

## Routes

| Path | Purpose |
|---|---|
| `/bloom-evolve` | Public landing + buy tickets |
| `/bloom-evolve/success?ref=…` | Post-payment confirmation (polls DB) |
| `/bloom-evolve/pay-by-eft?ref=…` | Manual EFT instructions (when `PAYMENT_MODE=manual_eft`) |
| `/bloom-evolve/tickets/<token>` | Single ticket QR view (linked from email) |
| `/bloom-evolve/scan` | Door scanner PWA (passcode-protected) |
| `/bloom-evolve/admin` | Sales dashboard (passcode-protected) |
| `/bloom-evolve/api/checkout` | POST: form → renders auto-submit form to PayFast |
| `/bloom-evolve/api/webhooks/payfast` | POST: PayFast ITN → issue tickets + email |
| `/bloom-evolve/api/checkin` | POST: scanner → mark ticket used |

## Door check-in workflow

1. Open `https://sbuciechef.net/bloom-evolve/scan` on phone
2. Enter shared `SCANNER_PASSCODE` + your name
3. Point camera at QR — instant green/amber/red banner

## Updating the price

```sql
update events set price_cents = 75000 where slug = 'bloom-evolve';
```

No deploy needed — page is `force-dynamic`.

## Dev fee

15% (configurable via `events.dev_fee_bps` or `DEV_FEE_BPS` env). Tracked per order. Dashboard shows gross / dev fee / client net / outstanding payouts. PayFast doesn't have native multi-recipient splits like Paystack — payouts to client are recorded manually via admin dashboard.
