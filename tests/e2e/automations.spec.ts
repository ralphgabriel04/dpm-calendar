import { test, expect } from "@playwright/test";
import { login } from "./helpers";

/**
 * Wave 5B — Automations (Rules + If/Then builder).
 *
 * Auth-gated (dev "Demo Account" provider + DB); runs in CI. No seed required
 * (empty state renders). See docs/E2E.md.
 */
test.describe("automations (Wave 5B)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto("/automations");
  });

  test("renders header + both tabs", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /^automations$/i }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /^règles$/i })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /builder if\/then/i }),
    ).toBeVisible();
  });

  test("the Builder tab shows the If/Then form", async ({ page }) => {
    await page.getByRole("button", { name: /builder if\/then/i }).click();
    await expect(page.getByText(/conditions \(if\)/i)).toBeVisible();
    await expect(page.getByText(/actions \(then\)/i)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /créer la règle/i }),
    ).toBeVisible();
  });

  test("/rules redirects to /automations", async ({ page }) => {
    await page.goto("/rules");
    await page.waitForURL(/\/automations(\/|$|\?)/, { timeout: 10_000 });
    await expect(
      page.getByRole("heading", { name: /^automations$/i }),
    ).toBeVisible();
  });
});
