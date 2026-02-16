-- 003_add_raw_to_recipe_ingredients.sql
-- Add missing columns to recipe_ingredients to match application schema.

alter table recipe_ingredients add column raw text;
alter table recipe_ingredients add column created_at timestamptz not null default now();