import { test, expect } from "@playwright/test";
import { login } from "./helpers";

/**
 * Wave 5A — Notifications.
 *
 * Auth-gated (dev "Demo Account" provider + DB); runs in CI against a seeded
 * test database. No seeded notifications required (the empty state renders).
 * See docs/E2E.md.
 */
test.describe("notifications (Wave 5A)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto("/notifications");
  });

  test("renders header, filters and mark-all action", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /^notifications$/i }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /toutes/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /non lues/i })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /tout marquer comme lu/i }),
    ).toBeVisible();
  });

  test("shows the per-type preferences section (real typeSettings)", async ({
    page,
  }) => {
    await expect(page.getByText(/types de notifications/i)).toBeVisible();
    await expect(page.getByText(/rappels calendrier/i)).toBeVisible();
  });

  test("switching filters keeps the inbox visible", async ({ page }) => {
    await page.getByRole("button", { name: /non lues/i }).click();
    // Inbox area still present (list or empty state) — no crash.
    await expect(
      page.getByRole("heading", { name: /^notifications$/i }),
    ).toBeVisible();
  });
});
