-- ============================================================================
-- Cafe POS — Supabase schema
-- Run this once in the Supabase SQL editor (Project > SQL Editor > New query)
-- ============================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- PROFILES (extends auth.users). role = 'admin' | 'billing'
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role text not null check (role in ('admin', 'billing')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- INGREDIENTS (raw stock)
-- ---------------------------------------------------------------------------
create table if not exists public.ingredients (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  unit text not null default 'g',            -- g, ml, pcs, kg, l...
  stock_qty numeric not null default 0,
  low_stock_threshold numeric not null default 0,
  cost_per_unit numeric not null default 0,   -- cost in your currency per 1 unit
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- MENU ITEMS
-- ---------------------------------------------------------------------------
create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'General',
  price numeric not null default 0,
  is_available boolean not null default true,
  image_url text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- RECIPE ITEMS — how much of each ingredient a menu item consumes
-- ---------------------------------------------------------------------------
create table if not exists public.recipe_items (
  id uuid primary key default gen_random_uuid(),
  menu_item_id uuid not null references public.menu_items(id) on delete cascade,
  ingredient_id uuid not null references public.ingredients(id) on delete restrict,
  qty_required numeric not null default 0,
  unique (menu_item_id, ingredient_id)
);

-- ---------------------------------------------------------------------------
-- ORDERS
-- ---------------------------------------------------------------------------
create sequence if not exists public.order_token_seq start 1;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  token_number int not null default nextval('public.order_token_seq'),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'completed')),
  customer_note text,
  total_amount numeric not null default 0,
  payment_method text check (payment_method in ('cash', 'card', 'upi')),
  rejected_reason text,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  paid_at timestamptz
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  item_name text not null,       -- snapshot, survives menu edits
  unit_price numeric not null,   -- snapshot
  qty int not null default 1
);

-- ---------------------------------------------------------------------------
-- Helper: cost of a single order (based on current ingredient costs)
-- ---------------------------------------------------------------------------
create or replace view public.order_costs as
select
  oi.order_id,
  coalesce(sum(ri.qty_required * ing.cost_per_unit * oi.qty), 0) as ingredient_cost
from public.order_items oi
left join public.recipe_items ri on ri.menu_item_id = oi.menu_item_id
left join public.ingredients ing on ing.id = ri.ingredient_id
group by oi.order_id;

-- ---------------------------------------------------------------------------
-- ROLE HELPER
-- ---------------------------------------------------------------------------
create or replace function public.current_role()
returns text
language sql stable security definer
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- ---------------------------------------------------------------------------
-- RPCs (security definer so the client never needs direct write access
-- to ingredients/orders — only staff accounts can call these)
-- ---------------------------------------------------------------------------

-- Accept an order: locks it in and deducts recipe ingredients from stock
create or replace function public.accept_order(p_order_id uuid)
returns void
language plpgsql security definer
as $$
declare
  v_role text := public.current_role();
begin
  if v_role not in ('admin', 'billing') then
    raise exception 'not authorized';
  end if;

  update public.ingredients ing
  set stock_qty = ing.stock_qty - deductions.total_qty
  from (
    select ri.ingredient_id, sum(ri.qty_required * oi.qty) as total_qty
    from public.order_items oi
    join public.recipe_items ri on ri.menu_item_id = oi.menu_item_id
    where oi.order_id = p_order_id
    group by ri.ingredient_id
  ) as deductions
  where ing.id = deductions.ingredient_id;

  update public.orders
  set status = 'accepted', accepted_at = now()
  where id = p_order_id and status = 'pending';
end;
$$;

-- Reject an order (no stock deducted)
create or replace function public.reject_order(p_order_id uuid, p_reason text default null)
returns void
language plpgsql security definer
as $$
begin
  if public.current_role() not in ('admin', 'billing') then
    raise exception 'not authorized';
  end if;

  update public.orders
  set status = 'rejected', rejected_reason = p_reason
  where id = p_order_id and status = 'pending';
end;
$$;

-- Mark an accepted order as paid / completed
create or replace function public.mark_order_paid(p_order_id uuid, p_method text)
returns void
language plpgsql security definer
as $$
begin
  if public.current_role() not in ('admin', 'billing') then
    raise exception 'not authorized';
  end if;
  if p_method not in ('cash', 'card', 'upi') then
    raise exception 'invalid payment method';
  end if;

  update public.orders
  set status = 'completed', payment_method = p_method, paid_at = now()
  where id = p_order_id and status = 'accepted';
end;
$$;

-- ---------------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.ingredients enable row level security;
alter table public.menu_items enable row level security;
alter table public.recipe_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- profiles: a user can read their own profile
create policy "read own profile" on public.profiles
  for select using (auth.uid() = id);

-- menu_items: public can browse available items; staff manage
create policy "public read menu" on public.menu_items
  for select using (true);
create policy "admin write menu" on public.menu_items
  for all using (public.current_role() = 'admin')
  with check (public.current_role() = 'admin');

-- recipe_items: staff only
create policy "staff read recipes" on public.recipe_items
  for select using (public.current_role() in ('admin', 'billing'));
create policy "admin write recipes" on public.recipe_items
  for all using (public.current_role() = 'admin')
  with check (public.current_role() = 'admin');

-- ingredients: staff only
create policy "staff read ingredients" on public.ingredients
  for select using (public.current_role() in ('admin', 'billing'));
create policy "admin write ingredients" on public.ingredients
  for all using (public.current_role() = 'admin')
  with check (public.current_role() = 'admin');

-- orders: public can create + read (no accounts for takeaway customers);
-- updates only happen through the security-definer RPCs above.
create policy "public create order" on public.orders
  for insert with check (true);
create policy "public read orders" on public.orders
  for select using (true);
create policy "staff update orders" on public.orders
  for update using (public.current_role() in ('admin', 'billing'));

create policy "public create order items" on public.order_items
  for insert with check (true);
create policy "public read order items" on public.order_items
  for select using (true);

-- ---------------------------------------------------------------------------
-- REALTIME (so the billing queue updates live)
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.orders;
alter publication supabase_realtime add table public.order_items;
alter publication supabase_realtime add table public.ingredients;

-- ---------------------------------------------------------------------------
-- SEED DATA (sample cafe menu — edit or delete as you like)
-- ---------------------------------------------------------------------------
insert into public.ingredients (name, unit, stock_qty, low_stock_threshold, cost_per_unit) values
  ('Espresso Beans', 'g', 5000, 500, 1.2),
  ('Milk', 'ml', 10000, 1000, 0.06),
  ('Sugar', 'g', 5000, 500, 0.03),
  ('Bread Loaf', 'pcs', 40, 10, 25),
  ('Butter', 'g', 2000, 300, 0.5),
  ('Cheese Slice', 'pcs', 100, 20, 8)
on conflict (name) do nothing;

insert into public.menu_items (name, category, price) values
  ('Espresso', 'Coffee', 90),
  ('Cappuccino', 'Coffee', 130),
  ('Cafe Latte', 'Coffee', 140),
  ('Grilled Cheese Sandwich', 'Snacks', 110),
  ('Buttered Toast', 'Snacks', 60)
on conflict do nothing;

-- link a couple of recipes for the sample data
insert into public.recipe_items (menu_item_id, ingredient_id, qty_required)
select m.id, i.id, v.qty from (values
  ('Espresso', 'Espresso Beans', 18),
  ('Cappuccino', 'Espresso Beans', 18),
  ('Cappuccino', 'Milk', 120),
  ('Cafe Latte', 'Espresso Beans', 18),
  ('Cafe Latte', 'Milk', 180),
  ('Grilled Cheese Sandwich', 'Bread Loaf', 2),
  ('Grilled Cheese Sandwich', 'Butter', 10),
  ('Grilled Cheese Sandwich', 'Cheese Slice', 2),
  ('Buttered Toast', 'Bread Loaf', 2),
  ('Buttered Toast', 'Butter', 8)
) as v(menu_name, ing_name, qty)
join public.menu_items m on m.name = v.menu_name
join public.ingredients i on i.name = v.ing_name
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- To create your first staff logins:
-- 1. Supabase Dashboard > Authentication > Users > Add user (set email + password)
-- 2. Then run, for each user:
--    insert into public.profiles (id, full_name, role)
--    values ('<user-uuid-from-auth-users>', 'Your Name', 'admin');  -- or 'billing'
-- ---------------------------------------------------------------------------
