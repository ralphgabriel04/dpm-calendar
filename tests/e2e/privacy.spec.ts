import { test, expect } from "@playwright/test";
import { login } from "./helpers";

/**
 * Wave 6.2 — Privacy center smoke (`/settings/privacy`).
 *
 * Auth-gated (dev "Demo Account" provider + DB); runs in CI. No seed required.
 * Under the demo JWT session strategy the sessions/connected-accounts lists are
 * genuinely empty (honest empty states); the section cards still render. All
 * labels come from the `privacyCenter` i18n namespace. See docs/E2E.md.
 */
test.describe("privacy center (Wave 6.2 — smoke)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto("/settings/privacy");
  });

  test("renders the Privacy header + reassurance banner", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /confidentialit[eé] & donn[eé]es/i }),
    ).toBeVisible();
    await expect(
      page.getByText(/votre calendrier est priv[eé] par d[eé]faut/i),
    ).toBeVisible();
  });

  test("shows the real privacy sections", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /^vos donn[eé]es$/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /applications connect[eé]es/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /journal d'acc[eè]s/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /sessions actives/i }),
    ).toBeVisible();
  });

  test("exposes the account deletion action", async ({ page }) => {
    await expect(
      page.getByRole("button", { name: /supprimer mon compte/i }),
    ).toBeVisible();
  });

  test("is reachable from Settings via the privacy shortcut", async ({
    page,
  }) => {
    await page.goto("/settings");
    await page.getByRole("link", { name: /confidentialit[eé] & donn[eé]es/i }).click();
    await expect(page).toHaveURL(/\/settings\/privacy$/);
  });
});
