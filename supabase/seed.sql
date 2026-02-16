-- seed.sql
-- Development seed data for family meal planner
-- Note: This bypasses RLS since it runs as postgres superuser.

-- Create a test family
insert into families (id, name) values
  ('a0000000-0000-0000-0000-000000000001', 'The Smiths');

-- Seed default meal slots
insert into meal_slots (family_id, name, sort_order, is_default) values
  ('a0000000-0000-0000-0000-000000000001', 'breakfast', 0, true),
  ('a0000000-0000-0000-0000-000000000001', 'lunch', 1, true),
  ('a0000000-0000-0000-0000-000000000001', 'dinner', 2, true);

-- Sample recipe
insert into recipes (id, family_id, title, servings, instructions) values
  ('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001',
   'Simple Tacos', 4, 'Brown meat, season with taco spices, serve in tortillas with toppings.');

insert into recipe_ingredients (recipe_id, name, quantity, unit, category, sort_order) values
  ('b0000000-0000-0000-0000-000000000001', 'ground beef', 1, 'lb', 'protein', 0),
  ('b0000000-0000-0000-0000-000000000001', 'taco seasoning', 1, 'packet', 'pantry', 1),
  ('b0000000-0000-0000-0000-000000000001', 'tortillas', 8, 'pieces', 'pantry', 2),
  ('b0000000-0000-0000-0000-000000000001', 'shredded cheese', 1, 'cups', 'dairy', 3),
  ('b0000000-0000-0000-0000-000000000001', 'lettuce', 1, 'cups', 'produce', 4);

-- Sample planned meal (dinner tonight linked to recipe)
insert into planned_meals (family_id, date, meal_slot_id, title, recipe_id) values
  ('a0000000-0000-0000-0000-000000000001', current_date,
   (select id from meal_slots where family_id = 'a0000000-0000-0000-0000-000000000001' and name = 'dinner'),
   'Simple Tacos', 'b0000000-0000-0000-0000-000000000001');

-- Freetext planned meal (no recipe)
insert into planned_meals (family_id, date, meal_slot_id, title, notes) values
  ('a0000000-0000-0000-0000-000000000001', current_date + 1,
   (select id from meal_slots where family_id = 'a0000000-0000-0000-0000-000000000001' and name = 'dinner'),
   'Pizza Night', 'Order from Mario''s');
