-- =====================================================================
-- ORDERS: every order a customer sends from the website.
-- When a customer fills the order form and taps "Order on WhatsApp",
-- the website saves the order here (name, phone, address, items, total)
-- before WhatsApp opens. The owner sees them in Admin > Orders and moves
-- each one through: new -> confirmed -> shipped -> delivered (or cancelled).
-- Anyone can ADD an order (that is how the website records it).
-- Only the owner (admin_users) can READ, UPDATE or DELETE orders.
-- Safe to run more than once. Run it in Supabase > SQL Editor.
-- =====================================================================
create table if not exists public.orders (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  order_code text not null unique,          -- e.g. KL-7KQ2MX, also written in the WhatsApp message
  source text not null default 'cart',      -- 'cart' (bag) or 'product' (product page)
  customer_name text not null,
  phone text not null,
  alt_phone text not null default '',
  address text not null default '',
  pin text not null default '',
  city text not null default '',
  district text not null default '',
  state text not null default '',
  notes text not null default '',
  items jsonb not null,                     -- [{name, sku, slug, size, colour, qty, price}]
  total numeric(12, 2) not null default 0,
  status text not null default 'new'
    check (status in ('new', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  admin_note text not null default ''       -- owner's own note (tracking number etc.)
);
create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status);

-- Keep updated_at fresh whenever the owner changes an order.
create or replace function public.orders_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists orders_touch on public.orders;
create trigger orders_touch before update on public.orders
  for each row execute function public.orders_touch();

alter table public.orders enable row level security;

drop policy if exists "anyone places an order" on public.orders;
create policy "anyone places an order" on public.orders
  for insert to anon, authenticated
  with check (
    status = 'new'
    and admin_note = ''
    and order_code ~ '^KL-[A-Z0-9]{4,12}$'
    and source in ('cart', 'product')
    and char_length(customer_name) between 1 and 120
    and char_length(phone) between 6 and 20
    and char_length(alt_phone) <= 20
    and char_length(address) <= 500
    and char_length(pin) <= 10
    and char_length(city) <= 100
    and char_length(district) <= 100
    and char_length(state) <= 100
    and char_length(notes) <= 1000
    and jsonb_typeof(items) = 'array'
    and jsonb_array_length(items) between 1 and 50
    and pg_column_size(items) <= 20000
    and total between 0 and 10000000
  );

drop policy if exists "admin reads orders" on public.orders;
create policy "admin reads orders" on public.orders
  for select to authenticated using (public.is_admin());

drop policy if exists "admin updates orders" on public.orders;
create policy "admin updates orders" on public.orders
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin deletes orders" on public.orders;
create policy "admin deletes orders" on public.orders
  for delete to authenticated using (public.is_admin());

-- Customers may only fill in the order fields, never the status or the owner's note.
revoke all on public.orders from anon, authenticated;
grant insert (order_code, source, customer_name, phone, alt_phone, address, pin, city, district, state, notes, items, total)
  on public.orders to anon, authenticated;
grant select, delete on public.orders to authenticated;
grant update (status, admin_note) on public.orders to authenticated;
