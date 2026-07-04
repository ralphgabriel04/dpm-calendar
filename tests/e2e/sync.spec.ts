import { test, expect } from "@playwright/test";
import { login } from "./helpers";

/**
 * Wave 5C — Sync Center.
 *
 * Auth-gated (dev "Demo Account" provider + DB); runs in CI. No connected
 * calendar account required (connect cards + empty states render). See docs/E2E.md.
 */
test.describe("sync (Wave 5C)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto("/sync");
  });

  test("renders header and the three sections", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /centre de synchronisation/i }),
    ).toBeVisible();
    await expect(page.getByText(/comptes connectés/i)).toBeVisible();
    await expect(page.getByText(/^conflits$/i)).toBeVisible();
    await expect(
      page.getByText(/historique des synchronisations/i),
    ).toBeVisible();
  });

  test("shows provider connect cards when nothing is connected", async ({
    page,
  }) => {
    // Either a "Connecter" button (not connected) or an account card exists.
    await expect(page.getByText(/google calendar/i).first()).toBeVisible();
    await expect(page.getByText(/microsoft/i).first()).toBeVisible();
  });
});
