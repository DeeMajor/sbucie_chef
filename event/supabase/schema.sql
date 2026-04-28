-- Bloom & Evolve ticketing schema
-- Run in Supabase SQL editor (project → SQL → New query)

create extension if not exists pgcrypto;

create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  subtitle text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  venue text,
  price_cents int not null,
  currency text not null default 'zar',
  capacity int not null,
  active boolean not null default true,
  dev_fee_bps int not null default 1500,  -- 15.00% (1500 / 10000)
  created_at timestamptz not null default now()
);

-- For existing deployments
alter table events add column if not exists dev_fee_bps int not null default 1500;

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id),
  buyer_email text not null,
  buyer_name text not null,
  buyer_phone text,
  qty int not null check (qty > 0),
  attendee_names jsonb not null default '[]'::jsonb,
  total_cents int not null,
  dev_fee_cents int not null default 0,
  client_net_cents int not null default 0,
  fee_bps_at_sale int not null default 0,
  gateway_reference text unique,
  pf_payment_id text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  email_sent_at timestamptz
);

-- For existing deployments
alter table orders add column if not exists attendee_names jsonb not null default '[]'::jsonb;
alter table orders add column if not exists dev_fee_cents int not null default 0;
alter table orders add column if not exists client_net_cents int not null default 0;
alter table orders add column if not exists fee_bps_at_sale int not null default 0;
alter table orders add column if not exists gateway_reference text unique;
alter table orders add column if not exists pf_payment_id text;
alter table orders add column if not exists email_sent_at timestamptz;
alter table orders drop column if exists stripe_session_id;
alter table orders drop column if exists stripe_payment_intent_id;
-- Migrate from earlier Paystack column name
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

-- Payouts to client (manual EFT logged here for accounting)
create table if not exists payouts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id),
  amount_cents int not null check (amount_cents > 0),
  method text not null default 'eft',
  reference text,
  note text,
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists payouts_event_idx on payouts(event_id);
alter table payouts enable row level security;

create index if not exists orders_event_status_idx on orders(event_id, status);
create index if not exists orders_gateway_ref_idx on orders(gateway_reference);

create table if not exists tickets (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  event_id uuid not null references events(id),
  qr_token text unique not null,
  attendee_name text,
  used_at timestamptz,
  used_by text,
  created_at timestamptz not null default now()
);

create index if not exists tickets_qr_idx on tickets(qr_token);
create index if not exists tickets_event_idx on tickets(event_id);

create or replace view event_inventory as
select
  e.id,
  e.slug,
  e.title,
  e.capacity,
  coalesce(sum(o.qty) filter (where o.status = 'paid'), 0)::int as sold,
  greatest(0, e.capacity - coalesce(sum(o.qty) filter (where o.status = 'paid'), 0))::int as remaining
from events e
left join orders o on o.event_id = e.id
group by e.id;

alter table events enable row level security;
alter table orders enable row level security;
alter table tickets enable row level security;
-- All access via service-role key from Next.js server only. No anon policies.

-- Seed Bloom & Evolve event (price TBD; update price_cents when client confirms)
insert into events (slug, title, subtitle, starts_at, ends_at, venue, price_cents, currency, capacity)
values (
  'bloom-evolve',
  'Bloom & Evolve',
  'A Mother''s Day Experience by Chef Sbucie',
  '2026-05-09 10:00:00+02',
  '2026-05-09 16:00:00+02',
  '13 Hillfold Road, Hillcrest',
  0,
  'zar',
  100
)
on conflict (slug) do nothing;
