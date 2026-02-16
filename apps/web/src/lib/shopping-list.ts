import type { RecipeIngredient } from "@/lib/database.types";

export interface AggregatedIngredient {
  key: string;
  name: string;
  quantity: number | null;
  unit: string | null;
}

export function aggregateIngredients(
  ingredients: RecipeIngredient[]
): AggregatedIngredient[] {
  const map = new Map<string, AggregatedIngredient>();

  for (const ing of ingredients) {
    const normName = ing.name.toLowerCase().trim();
    const normUnit = (ing.unit ?? "").toLowerCase().trim();
    const key = `${normName}||${normUnit}`;

    const existing = map.get(key);
    if (existing) {
      if (existing.quantity != null && ing.quantity != null) {
        existing.quantity += ing.quantity;
      } else if (ing.quantity != null) {
        existing.quantity = ing.quantity;
      }
    } else {
      map.set(key, {
        key,
        name: normName,
        quantity: ing.quantity,
        unit: normUnit || null,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
}
