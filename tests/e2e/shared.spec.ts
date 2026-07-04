import { test, expect } from "@playwright/test";

/**
 * Wave 8a — Public shared-link view (`/shared/{token}`).
 *
 * PUBLIC (no auth): the page consumes `sharing.getSharedContent`. With no seed
 * we exercise the invalid/revoked-token path (NOT_FOUND → "Lien introuvable")
 * and the read-only chrome. All labels come from the `shared` i18n namespace.
 * See docs/E2E.md.
 */
test.describe("public shared link (Wave 8a — smoke)", () => {
  test("is publicly reachable (no login redirect) and read-only", async ({
    page,
  }) => {
    await page.goto("/shared/definitely-not-a-real-token");
    // Not redirected to /login.
    await expect(page).toHaveURL(/\/shared\//);
    await expect(page.getByText(/lecture seule/i)).toBeVisible();
    await expect(page.getByText(/partagé via dpm calendar/i)).toBeVisible();
  });

  test("shows an invalid/revoked message for an unknown token", async ({
    page,
  }) => {
    await page.goto("/shared/definitely-not-a-real-token");
    await expect(
      page.getByRole("heading", { name: /lien introuvable/i }),
    ).toBeVisible();
  });
});
