import { test, expect } from "@playwright/test";
import { login } from "./helpers";

/**
 * Wave 6.3 — Billing re-skin smoke (`/billing`).
 *
 * Auth-gated (dev "Demo Account" provider + DB); runs in CI. No seed required.
 * Without Stripe env the page reports FREE truthfully (not-configured banner)
 * and still renders real usage counts + the plan catalogue from
 * `billing.getPlans`. All labels come from the `billing` i18n namespace.
 */
test.describe("billing (Wave 6.3 — smoke)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto("/billing");
  });

  test("renders the Billing header", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /^abonnement$/i }),
    ).toBeVisible();
  });

  test("shows the real usage section", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /^utilisation$/i }),
    ).toBeVisible();
    // Usage labels come from billing.usage_* — at least Tasks + Calendars.
    await expect(page.getByText(/^tâches$/i).first()).toBeVisible();
    await expect(page.getByText(/^calendriers$/i).first()).toBeVisible();
  });

  test("shows the plan catalogue (from billing.getPlans)", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /^gratuit$/i }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: /^pro$/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /^équipe$/i })).toBeVisible();
  });
});
