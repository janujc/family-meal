-- 002_disable_rls_dev.sql
-- DEV ONLY: Disable RLS so we can query without auth.
-- Revert this migration when adding real authentication.

alter table families disable row level security;
alter table family_members disable row level security;
alter table meal_slots disable row level security;
alter table planned_meals disable row level security;
alter table recipes disable row level security;
alter table recipe_ingredients disable row level security;
