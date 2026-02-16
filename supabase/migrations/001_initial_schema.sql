-- 001_initial_schema.sql
-- Family Meal Planner: tables, constraints, indexes, and RLS policies

-- ============================================================
-- Tables
-- ============================================================

create table families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table family_members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  display_name text not null,
  created_at timestamptz not null default now(),
  unique (user_id)
);

create table meal_slots (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  name text not null,
  sort_order int not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique (family_id, name)
);

create table recipes (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  title text not null,
  source_url text,
  servings int,
  instructions text,
  created_by uuid references family_members on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table planned_meals (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families on delete cascade,
  date date not null,
  meal_slot_id uuid not null references meal_slots on delete cascade,
  title text not null,
  recipe_id uuid references recipes on delete set null,
  notes text,
  created_by uuid references family_members on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (family_id, date, meal_slot_id)
);

create table recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes on delete cascade,
  name text not null,
  quantity numeric,
  unit text,
  category text,
  sort_order int not null default 0
);

-- ============================================================
-- Indexes
-- ============================================================

create index idx_family_members_family_id on family_members (family_id);
create index idx_family_members_user_id on family_members (user_id);
create index idx_meal_slots_family_id on meal_slots (family_id);
create index idx_planned_meals_family_id_date on planned_meals (family_id, date);
create index idx_planned_meals_recipe_id on planned_meals (recipe_id);
create index idx_recipes_family_id on recipes (family_id);
create index idx_recipe_ingredients_recipe_id on recipe_ingredients (recipe_id);

-- ============================================================
-- Row-Level Security
-- ============================================================

alter table families enable row level security;
alter table family_members enable row level security;
alter table meal_slots enable row level security;
alter table planned_meals enable row level security;
alter table recipes enable row level security;
alter table recipe_ingredients enable row level security;

-- Helper: returns family_ids the current user belongs to
create or replace function user_family_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select family_id from public.family_members where user_id = auth.uid();
$$;

-- families
create policy "family_access" on families
  for all using (id in (select user_family_ids()));

-- family_members
create policy "family_access" on family_members
  for all using (family_id in (select user_family_ids()));

-- meal_slots
create policy "family_access" on meal_slots
  for all using (family_id in (select user_family_ids()));

-- planned_meals
create policy "family_access" on planned_meals
  for all using (family_id in (select user_family_ids()));

-- recipes
create policy "family_access" on recipes
  for all using (family_id in (select user_family_ids()));

-- recipe_ingredients (via join to recipes)
create policy "family_access" on recipe_ingredients
  for all using (recipe_id in (
    select id from public.recipes where family_id in (select user_family_ids())
  ));

-- ============================================================
-- Family creation helper (call after signup)
-- ============================================================

create or replace function create_family_for_user(
  family_name text,
  member_display_name text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_family_id uuid;
begin
  -- Create family
  insert into public.families (name)
  values (family_name)
  returning id into new_family_id;

  -- Add user as admin
  insert into public.family_members (family_id, user_id, role, display_name)
  values (new_family_id, auth.uid(), 'admin', member_display_name);

  -- Seed default meal slots
  insert into public.meal_slots (family_id, name, sort_order, is_default) values
    (new_family_id, 'breakfast', 0, true),
    (new_family_id, 'lunch', 1, true),
    (new_family_id, 'dinner', 2, true);

  return new_family_id;
end;
$$;
