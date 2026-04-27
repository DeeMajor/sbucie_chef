# Bloom & Evolve — ticketing subapp

Next.js 16 subapp served at `sbuciechef.net/bloom-evolve`. Paystack (ZAR) + Supabase + Resend (email) + QR check-in.

## One-time setup

### 1. Supabase project (free tier)

1. Create project at https://supabase.com
2. Project Settings → API → copy `Project URL`, `anon key`, `service_role key`
3. SQL Editor → paste `supabase/schema.sql` → Run
4. Update the seeded event row's `price_cents` once price is confirmed:
   ```sql
   update events set price_cents = 75000 where slug = 'bloom-evolve'; -- R750
   ```

### 2. Paystack account (SA, ZAR)

1. Sign up at https://dashboard.paystack.com (country: South Africa)
2. Toggle **Test mode** ON
3. Settings → API Keys & Webhooks → copy:
   - `Test Secret Key` → `PAYSTACK_SECRET_KEY`
   - `Test Public Key` → `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY`
4. Set webhook URL (test + live):
   - `https://sbuciechef.net/bloom-evolve/api/webhooks/paystack`
   - Signature uses `PAYSTACK_SECRET_KEY` (no separate `whsec_`)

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
# After cloning repo to /var/www/chefsbucie
cp /var/www/chefsbucie/event/.env.example /var/www/chefsbucie/event/.env.production
nano /var/www/chefsbucie/event/.env.production   # fill in values
```

Set `NEXT_PUBLIC_SITE_URL=https://sbuciechef.net`.

## Local dev

```bash
npm run dev
# → http://localhost:3000/bloom-evolve
```

For Paystack webhook locally (optional — success page has fulfilment fallback):
```bash
npx localtunnel --port 3000
# Paste tunnel URL in Paystack dashboard test webhook field
```

## Deploy

```bash
# On VPS as root:
bash /var/www/chefsbucie/deploy.sh -d sbuciechef.net -s
```

The script:
- pulls latest code
- installs deps + builds Next.js
- starts/restarts PM2 process `bloom-evolve` on port 3001
- writes Nginx config that proxies `/bloom-evolve/*` to PM2 and serves the static site at `/`

## Routes

| Path | Purpose |
|---|---|
| `/bloom-evolve` | Public landing + buy tickets |
| `/bloom-evolve/success?reference=…` | Post-payment confirmation (with fulfilment fallback) |
| `/bloom-evolve/tickets/<token>` | Single ticket QR view (linked from email) |
| `/bloom-evolve/scan` | Door scanner PWA (passcode-protected) |
| `/bloom-evolve/admin` | Sales dashboard (passcode-protected) |
| `/bloom-evolve/api/checkout` | POST: form → Paystack initialize |
| `/bloom-evolve/api/webhooks/paystack` | POST: Paystack → issue tickets + email |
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

15% (configurable via `events.dev_fee_bps` or `DEV_FEE_BPS` env). Tracked per order. Dashboard shows gross / dev fee / client net / outstanding payouts. Set `PAYSTACK_SPLIT_CODE` or `PAYSTACK_SUBACCOUNT_CODE` to auto-split via Paystack.
