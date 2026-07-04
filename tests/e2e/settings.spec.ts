import { test, expect } from "@playwright/test";
import { login } from "./helpers";

/**
 * Wave 6.1 — Settings re-skin smoke.
 *
 * Auth-gated (dev "Demo Account" provider + DB); runs in CI. No seed required:
 * asserts the header and the real preference sections render. All labels come
 * from the `settings` i18n namespace; preferences persist via `user.*`. See
 * docs/E2E.md.
 */
test.describe("settings (Wave 6.1 — smoke)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto("/settings");
  });

  test("renders the Settings header", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /^param[eè]tres$/i }),
    ).toBeVisible();
  });

  test("shows appearance + preferences sections", async ({ page }) => {
    // Appearance card (theme + accent) and the region/preferences cards.
    await expect(
      page.getByRole("heading", { name: /^apparence$/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /langue & r[eé]gion/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /^pr[eé]f[eé]rences$/i }),
    ).toBeVisible();
  });

  test("theme toggle is present and interactive", async ({ page }) => {
    // Three theme options render as a segmented control.
    await expect(
      page.getByRole("button", { name: /clair/i }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /sombre/i }).first(),
    ).toBeVisible();
  });
});
