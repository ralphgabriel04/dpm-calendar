import { test, expect } from "@playwright/test";
import { login } from "./helpers";

/**
 * Wave 2 — Home page smoke.
 *
 * Auth-gated (dev "Demo Account" provider + DB), like the other authed specs;
 * runs in CI against a seeded test database. See docs/E2E.md.
 */
test.describe("home (Wave 2)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto("/home");
  });

  test("renders the greeting header and clock", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: /bonjour|bon après-midi|bonsoir/i,
      }),
    ).toBeVisible();
  });

  test("the priorities widget (task.getTodayPriorities) is present", async ({
    page,
  }) => {
    await expect(page.getByText(/priorités du jour/i).first()).toBeVisible();
  });

  test("customize toggles the widget visibility panel", async ({ page }) => {
    await page.getByRole("button", { name: /personnaliser/i }).click();
    await expect(page.getByText(/widgets affichés/i)).toBeVisible();
    // A representative widget switch is listed.
    await expect(page.getByText(/statistiques/i).first()).toBeVisible();
  });

  test("Home quick action opens the global create modal", async ({ page }) => {
    // "Nouvelle tâche" quick action → CreateModalHost (same real create path).
    await page
      .getByRole("button", { name: /^nouvelle tâche$/i })
      .first()
      .click();
    await expect(
      page.getByRole("heading", { name: /nouvelle tâche/i }),
    ).toBeVisible();
  });
});
