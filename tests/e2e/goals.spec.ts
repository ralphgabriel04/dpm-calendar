import { test, expect } from "@playwright/test";
import { login } from "./helpers";

/**
 * Wave 3B — Goals.
 *
 * Auth-gated (dev "Demo Account" provider + DB); runs in CI against a seeded
 * test database. The card-actions test needs at least one seeded goal and skips
 * gracefully when none exists. See docs/E2E.md.
 */
test.describe("goals (Wave 3B)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto("/goals");
  });

  test("lists goals with header + stat cards", async ({ page }) => {
    await expect(page.getByRole("heading", { name: /^objectifs$/i })).toBeVisible();
    await expect(page.getByText(/progression moy\./i)).toBeVisible();
  });

  test("'Nouvel objectif' opens the create modal", async ({ page }) => {
    await page.getByRole("button", { name: /nouvel objectif/i }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("goal card menu exposes progress + link-habit actions", async ({ page }) => {
    const cards = page.locator("div.group.rounded-lg");
    const count = await cards.count();
    test.skip(count === 0, "no seeded goal for this user");

    // The card's only button is the ⋮ menu trigger.
    await cards.first().getByRole("button").first().click();
    await expect(
      page.getByRole("menuitem", { name: /ajouter une progression/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("menuitem", { name: /lier une habitude/i }),
    ).toBeVisible();
  });
});
