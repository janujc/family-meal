import { test, expect } from "@playwright/test";
import postgres from "postgres";

const SUPABASE_DB_URL =
  process.env.SUPABASE_DB_URL ??
  "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

const FAMILY_ID = "a0000000-0000-0000-0000-000000000001";
const SLOT_ID = "c0000000-0000-0000-0000-e2e000000002";
const MEAL_1_ID = "d0000000-0000-0000-0000-e2e000000010";
const MEAL_2_ID = "d0000000-0000-0000-0000-e2e000000011";

function getMonday(): string {
  const d = new Date();
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  return d.toISOString().split("T")[0];
}

test.describe("Multiple meals per slot", () => {
  let sql: ReturnType<typeof postgres>;
  let slotId = SLOT_ID;
  let createdSlot = false;
  const monday = getMonday();

  test.beforeAll(async () => {
    sql = postgres(SUPABASE_DB_URL);

    await sql`
      INSERT INTO families (id, name)
      VALUES (${FAMILY_ID}, 'Test Family')
      ON CONFLICT (id) DO NOTHING
    `;

    // Use existing dinner slot if present, otherwise create one
    const [slot] = await sql`
      INSERT INTO meal_slots (id, family_id, name, sort_order)
      VALUES (${slotId}, ${FAMILY_ID}, 'dinner', 10)
      ON CONFLICT (family_id, name) DO UPDATE SET sort_order = meal_slots.sort_order
      RETURNING id
    `;
    createdSlot = slot.id === SLOT_ID;
    slotId = slot.id;

    // Insert two meals on the same slot + date
    await sql`
      INSERT INTO planned_meals (id, family_id, date, meal_slot_id, title)
      VALUES
        (${MEAL_1_ID}, ${FAMILY_ID}, ${monday}, ${slotId}, 'E2E Test Dish Alpha'),
        (${MEAL_2_ID}, ${FAMILY_ID}, ${monday}, ${slotId}, 'E2E Test Dish Beta')
      ON CONFLICT (id) DO NOTHING
    `;
  });

  test.afterAll(async () => {
    await sql`DELETE FROM planned_meals WHERE id IN (${MEAL_1_ID}, ${MEAL_2_ID})`;
    if (createdSlot) {
      await sql`DELETE FROM meal_slots WHERE id = ${slotId}`;
    }
    await sql.end();
  });

  test("displays multiple dishes in the same cell", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByText("E2E Test Dish Alpha")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("E2E Test Dish Beta")).toBeVisible();
  });

  test("add button opens an empty form when slot already has dishes", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByText("E2E Test Dish Alpha")).toBeVisible({ timeout: 10_000 });

    // Find the specific cell div containing both meals and click its "+" button.
    // The cell is a direct child div of the grid that contains both dish names.
    const cell = page.locator(".bg-background.flex.flex-col", { hasText: "E2E Test Dish Alpha" }).filter({ hasText: "E2E Test Dish Beta" });
    await cell.getByRole("button", { name: "+" }).click();

    // The dialog should open with an empty title field
    const titleInput = page.getByLabel("Meal");
    await expect(titleInput).toBeVisible();
    await expect(titleInput).toHaveValue("");
  });

  test("clicking an existing dish opens the form pre-filled with that dish", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByText("E2E Test Dish Alpha")).toBeVisible({ timeout: 10_000 });

    await page.getByText("E2E Test Dish Alpha").click();

    const titleInput = page.getByLabel("Meal");
    await expect(titleInput).toBeVisible();
    await expect(titleInput).toHaveValue("E2E Test Dish Alpha");
  });

  test("deleting one dish does not affect the other", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByText("E2E Test Dish Alpha")).toBeVisible({ timeout: 10_000 });

    // Click the first dish and delete it
    await page.getByText("E2E Test Dish Alpha").click();
    await page.getByRole("button", { name: "Delete" }).click();

    // The other dish should still be visible
    await expect(page.getByText("E2E Test Dish Beta")).toBeVisible();
    await expect(page.getByText("E2E Test Dish Alpha")).not.toBeVisible();

    // Re-insert for cleanup consistency
    await sql`
      INSERT INTO planned_meals (id, family_id, date, meal_slot_id, title)
      VALUES (${MEAL_1_ID}, ${FAMILY_ID}, ${monday}, ${slotId}, 'E2E Test Dish Alpha')
      ON CONFLICT (id) DO NOTHING
    `;
  });
});
