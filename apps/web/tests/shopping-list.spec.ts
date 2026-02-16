import { test, expect } from "@playwright/test";
import postgres from "postgres";

const SUPABASE_DB_URL =
  process.env.SUPABASE_DB_URL ??
  "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

// Use the same family ID as the app so Supabase queries match
const FAMILY_ID = "a0000000-0000-0000-0000-000000000001";
const RECIPE_ID = "b0000000-0000-0000-0000-e2e000000001";
const SLOT_ID = "c0000000-0000-0000-0000-e2e000000001";
const PLANNED_MEAL_ID = "d0000000-0000-0000-0000-e2e000000001";
const ING_IDS = [
  "e0000000-0000-0000-0000-e2e000000001",
  "e0000000-0000-0000-0000-e2e000000002",
  "e0000000-0000-0000-0000-e2e000000003",
];

function getMonday(): string {
  const d = new Date();
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  return d.toISOString().split("T")[0];
}

test.describe("Shopping list", () => {
  let sql: ReturnType<typeof postgres>;

  test.beforeAll(async () => {
    sql = postgres(SUPABASE_DB_URL);

    await sql`
      INSERT INTO families (id, name)
      VALUES (${FAMILY_ID}, 'Test Family')
      ON CONFLICT (id) DO NOTHING
    `;

    await sql`
      INSERT INTO recipes (id, family_id, title)
      VALUES (${RECIPE_ID}, ${FAMILY_ID}, 'Test Recipe')
      ON CONFLICT (id) DO NOTHING
    `;

    await sql`
      INSERT INTO recipe_ingredients (id, recipe_id, name, quantity, unit, sort_order)
      VALUES
        (${ING_IDS[0]}, ${RECIPE_ID}, 'Chicken', 2, 'lb', 0),
        (${ING_IDS[1]}, ${RECIPE_ID}, 'Garlic', 3, 'clove', 1),
        (${ING_IDS[2]}, ${RECIPE_ID}, 'Olive Oil', 2, 'tbsp', 2)
      ON CONFLICT (id) DO NOTHING
    `;

    await sql`
      INSERT INTO meal_slots (id, family_id, name, sort_order)
      VALUES (${SLOT_ID}, ${FAMILY_ID}, 'Dinner', 0)
      ON CONFLICT (id) DO NOTHING
    `;

    const monday = getMonday();
    await sql`
      INSERT INTO planned_meals (id, family_id, date, meal_slot_id, title, recipe_id)
      VALUES (${PLANNED_MEAL_ID}, ${FAMILY_ID}, ${monday}, ${SLOT_ID}, 'Test Recipe', ${RECIPE_ID})
      ON CONFLICT (id) DO NOTHING
    `;
  });

  test.afterAll(async () => {
    // Only clean up test-specific rows — do NOT delete the family itself
    // since it may contain real data used by the app
    await sql`DELETE FROM planned_meals WHERE id = ${PLANNED_MEAL_ID}`;
    await sql`DELETE FROM recipe_ingredients WHERE recipe_id = ${RECIPE_ID}`;
    await sql`DELETE FROM recipes WHERE id = ${RECIPE_ID}`;
    await sql`DELETE FROM meal_slots WHERE id = ${SLOT_ID}`;
    await sql.end();
  });

  test("displays ingredients for planned recipes", async ({ page }) => {
    await page.goto("/shopping-list");

    await expect(
      page.getByText("No recipes planned for this week.")
    ).not.toBeVisible({ timeout: 10_000 });

    await expect(page.getByText("chicken")).toBeVisible();
    await expect(page.getByText("garlic")).toBeVisible();
    await expect(page.getByText("olive oil")).toBeVisible();
  });

  test("toggles checkbox on click", async ({ page }) => {
    await page.goto("/shopping-list");

    await expect(page.getByText("chicken")).toBeVisible({ timeout: 10_000 });

    const firstCheckbox = page.locator('input[type="checkbox"]').first();
    await firstCheckbox.click();
    await expect(firstCheckbox).toBeChecked();

    await firstCheckbox.click();
    await expect(firstCheckbox).not.toBeChecked();
  });
});
