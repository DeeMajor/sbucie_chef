-- Bloom & Evolve: Paystack → PayFast column migration
-- Paste into Supabase SQL Editor → Run. Idempotent (safe to re-run).

-- 1. Add new cols
alter table orders add column if not exists gateway_reference text unique;
alter table orders add column if not exists pf_payment_id text;

-- 2. Migrate paystack_reference → gateway_reference, then drop old col
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_name = 'orders' and column_name = 'paystack_reference'
  ) then
    update orders set gateway_reference = paystack_reference where gateway_reference is null;
    alter table orders drop column paystack_reference;
  end if;
end $$;

-- 3. Reindex
drop index if exists orders_paystack_ref_idx;
create index if not exists orders_gateway_ref_idx on orders(gateway_reference);

-- 4. Verify (run separately in editor to inspect)
-- select column_name from information_schema.columns
-- where table_name = 'orders'
--   and column_name in ('paystack_reference','gateway_reference','pf_payment_id');
