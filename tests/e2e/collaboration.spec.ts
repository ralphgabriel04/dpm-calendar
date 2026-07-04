import { test, expect } from "@playwright/test";
import { login } from "./helpers";

/**
 * Wave 5E.1 — Collaboration (members + roles + invitations, per space).
 *
 * Auth-gated (dev "Demo Account" provider + DB); runs in CI. Every user has an
 * auto-created personal space, so the members section renders. See docs/E2E.md.
 */
test.describe("collaboration (Wave 5E.1)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto("/collaboration");
  });

  test("renders header + members section", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /^collaboration$/i }),
    ).toBeVisible();
    await expect(page.getByText(/^membres/i).first()).toBeVisible();
  });

  test("owner of the personal space can invite (management UI visible)", async ({
    page,
  }) => {
    // The caller owns their personal space → invitations section is shown.
    await expect(page.getByText(/^invitations$/i)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /inviter/i }),
    ).toBeVisible();
  });

  test("share links + meeting polls sections (Wave 5E.2)", async ({ page }) => {
    await expect(page.getByText(/liens de partage/i)).toBeVisible();
    await expect(page.getByText(/sondages de réunion/i)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /créer le sondage/i }),
    ).toBeVisible();
  });

  test("activity feed + event discussion sections (Wave 5E.3)", async ({ page }) => {
    await expect(page.getByText(/activité récente/i)).toBeVisible();
    await expect(page.getByText(/discussion d'événement/i)).toBeVisible();
  });
});
