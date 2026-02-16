import { describe, expect, it } from "vitest";
import { aggregateIngredients } from "@/lib/shopping-list";
import type { RecipeIngredient } from "@/lib/database.types";

function makeIngredient(
  overrides: Partial<RecipeIngredient> & { name: string }
): RecipeIngredient {
  return {
    id: crypto.randomUUID(),
    recipe_id: "r1",
    quantity: null,
    unit: null,
    raw: null,
    sort_order: 0,
    created_at: new Date().toISOString(),
    ...overrides,
  };
}

describe("aggregateIngredients", () => {
  it("sums quantities for same ingredient + same unit", () => {
    const result = aggregateIngredients([
      makeIngredient({ name: "flour", quantity: 2, unit: "cup" }),
      makeIngredient({ name: "flour", quantity: 1, unit: "cup" }),
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].quantity).toBe(3);
    expect(result[0].unit).toBe("cup");
  });

  it("keeps separate entries for same ingredient with different units", () => {
    const result = aggregateIngredients([
      makeIngredient({ name: "butter", quantity: 2, unit: "tbsp" }),
      makeIngredient({ name: "butter", quantity: 1, unit: "cup" }),
    ]);
    expect(result).toHaveLength(2);
  });

  it("normalizes case and whitespace", () => {
    const result = aggregateIngredients([
      makeIngredient({ name: "  Flour ", quantity: 1, unit: " Cup " }),
      makeIngredient({ name: "flour", quantity: 2, unit: "cup" }),
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].quantity).toBe(3);
    expect(result[0].name).toBe("flour");
  });

  it("handles null quantities", () => {
    const result = aggregateIngredients([
      makeIngredient({ name: "salt" }),
      makeIngredient({ name: "salt", quantity: 1, unit: "tsp" }),
    ]);
    // null unit vs "tsp" → separate entries
    expect(result).toHaveLength(2);
  });

  it("preserves quantity when merging null with a value", () => {
    const result = aggregateIngredients([
      makeIngredient({ name: "pepper", quantity: null, unit: "tsp" }),
      makeIngredient({ name: "pepper", quantity: 0.5, unit: "tsp" }),
    ]);
    expect(result).toHaveLength(1);
    expect(result[0].quantity).toBe(0.5);
  });

  it("returns empty array for empty input", () => {
    expect(aggregateIngredients([])).toEqual([]);
  });

  it("sorts alphabetically by name", () => {
    const result = aggregateIngredients([
      makeIngredient({ name: "zucchini", quantity: 1 }),
      makeIngredient({ name: "apple", quantity: 2 }),
      makeIngredient({ name: "milk", quantity: 1, unit: "cup" }),
    ]);
    expect(result.map((r) => r.name)).toEqual(["apple", "milk", "zucchini"]);
  });
});
