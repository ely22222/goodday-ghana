create table if not exists public.goodday_deals (
  id uuid primary key default gen_random_uuid(),
  shop_user_id uuid not null references auth.users (id) on delete cascade,
  shop_name text not null check (char_length(trim(shop_name)) between 1 and 100),
  title text not null check (char_length(trim(title)) between 1 and 70),
  description text not null check (char_length(trim(description)) between 1 and 180),
  category text not null,
  price_ghs numeric(10, 2) not null check (price_ghs > 0),
  usual_price_ghs numeric(10, 2) not null check (usual_price_ghs > price_ghs),
  quantity integer not null check (quantity between 1 and 200),
  reserved_count integer not null default 0 check (reserved_count between 0 and quantity),
  location text not null check (char_length(trim(location)) between 1 and 80),
  region text not null check (region in (
    'Ahafo Region',
    'Ashanti Region',
    'Bono Region',
    'Bono East Region',
    'Central Region',
    'Eastern Region',
    'Greater Accra Region',
    'North East Region',
    'Northern Region',
    'Oti Region',
    'Savannah Region',
    'Upper East Region',
    'Upper West Region',
    'Volta Region',
    'Western Region',
    'Western North Region'
  )),
  pickup_ends_at timestamptz not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.goodday_deals
  drop constraint if exists goodday_deals_category_check;
alter table public.goodday_deals
  add constraint goodday_deals_category_check
  check (category in ('Ghanaian Local', 'Continental', 'Bakery', 'Produce', 'Prepared'));

create index if not exists goodday_deals_public_idx
  on public.goodday_deals (pickup_ends_at)
  where active = true;

create index if not exists goodday_deals_shop_idx
  on public.goodday_deals (shop_user_id, created_at desc);

create table if not exists public.goodday_reservations (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.goodday_deals (id) on delete cascade,
  pickup_code text not null unique check (char_length(pickup_code) = 16),
  price_ghs numeric(10, 2) not null check (price_ghs > 0),
  status text not null default 'reserved' check (status in ('reserved', 'picked_up')),
  created_at timestamptz not null default now()
);

create index if not exists goodday_reservations_deal_idx
  on public.goodday_reservations (deal_id, created_at desc);

alter table public.goodday_deals enable row level security;
alter table public.goodday_reservations enable row level security;

revoke all on table public.goodday_deals from anon, authenticated;
revoke all on table public.goodday_reservations from anon, authenticated;

grant select (
  id, shop_name, title, description, category, price_ghs, usual_price_ghs,
  quantity, reserved_count, location, region, pickup_ends_at, created_at, active
) on table public.goodday_deals to anon;
grant select (
  id, shop_user_id, shop_name, title, description, category, price_ghs,
  usual_price_ghs, quantity, reserved_count, location, region, pickup_ends_at,
  created_at, active
) on table public.goodday_deals to authenticated;
grant insert (
  shop_user_id, shop_name, title, description, category, price_ghs,
  usual_price_ghs, quantity, location, region, pickup_ends_at, active
) on table public.goodday_deals to authenticated;
grant update (active) on table public.goodday_deals to authenticated;

grant select (id, deal_id, pickup_code, price_ghs, status, created_at)
  on table public.goodday_reservations to authenticated;
grant update (status) on table public.goodday_reservations to authenticated;

drop policy if exists "Anyone can browse available Goodday deals" on public.goodday_deals;
create policy "Anyone can browse available Goodday deals"
  on public.goodday_deals
  for select
  to anon, authenticated
  using (
    (
      active = true
      and pickup_ends_at > now()
      and reserved_count < quantity
    )
    or shop_user_id = (select auth.uid())
  );

drop policy if exists "Shop owners can post their own deals" on public.goodday_deals;
create policy "Shop owners can post their own deals"
  on public.goodday_deals
  for insert
  to authenticated
  with check (
    shop_user_id = (select auth.uid())
    and pickup_ends_at > now()
  );

drop policy if exists "Shop owners can update their own deal status" on public.goodday_deals;
create policy "Shop owners can update their own deal status"
  on public.goodday_deals
  for update
  to authenticated
  using (shop_user_id = (select auth.uid()))
  with check (shop_user_id = (select auth.uid()));

drop policy if exists "Shop owners can read their reservations" on public.goodday_reservations;
create policy "Shop owners can read their reservations"
  on public.goodday_reservations
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.goodday_deals
      where goodday_deals.id = goodday_reservations.deal_id
        and goodday_deals.shop_user_id = (select auth.uid())
    )
  );

drop policy if exists "Shop owners can mark their reservations picked up" on public.goodday_reservations;
create policy "Shop owners can mark their reservations picked up"
  on public.goodday_reservations
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.goodday_deals
      where goodday_deals.id = goodday_reservations.deal_id
        and goodday_deals.shop_user_id = (select auth.uid())
    )
  )
  with check (
    status = 'picked_up'
    and exists (
      select 1
      from public.goodday_deals
      where goodday_deals.id = goodday_reservations.deal_id
        and goodday_deals.shop_user_id = (select auth.uid())
    )
  );

create or replace function public.goodday_reserve_deal(p_deal_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_deal public.goodday_deals%rowtype;
  created_reservation public.goodday_reservations%rowtype;
begin
  select *
    into selected_deal
    from public.goodday_deals
   where id = p_deal_id
     and active = true
     and pickup_ends_at > now()
     and reserved_count < quantity
   for update;

  if not found then
    raise exception 'This deal is no longer available.';
  end if;

  update public.goodday_deals
     set reserved_count = reserved_count + 1
   where id = selected_deal.id;

  insert into public.goodday_reservations (deal_id, pickup_code, price_ghs)
  values (
    selected_deal.id,
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)),
    selected_deal.price_ghs
  )
  returning * into created_reservation;

  return jsonb_build_object(
    'id', created_reservation.id,
    'pickup_code', created_reservation.pickup_code,
    'price_ghs', created_reservation.price_ghs,
    'deal_title', selected_deal.title,
    'shop_name', selected_deal.shop_name,
    'location', selected_deal.location,
    'region', selected_deal.region,
    'pickup_ends_at', selected_deal.pickup_ends_at
  );
end;
$$;

revoke all on function public.goodday_reserve_deal(uuid) from public;
grant execute on function public.goodday_reserve_deal(uuid) to anon, authenticated;
