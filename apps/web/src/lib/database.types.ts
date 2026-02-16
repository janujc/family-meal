// Hand-written types matching the Supabase schema.
// Replace with `supabase gen types typescript` when ready.

export interface MealSlot {
  id: string;
  family_id: string;
  name: string;
  sort_order: number;
  is_default: boolean;
  created_at: string;
}

export interface Recipe {
  id: string;
  family_id: string;
  title: string;
  source_url: string | null;
  servings: number | null;
  instructions: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface RecipeIngredient {
  id: string;
  recipe_id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  raw: string | null;
  sort_order: number;
  created_at: string;
}

export interface PlannedMeal {
  id: string;
  family_id: string;
  date: string;
  meal_slot_id: string;
  title: string;
  recipe_id: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}
