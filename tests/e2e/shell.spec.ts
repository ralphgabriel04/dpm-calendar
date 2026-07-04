import { test, expect } from "@playwright/test";
import { login } from "./helpers";

/**
 * Wave 1 shell smoke — the unified creation surface, command palette, right
 * sidebar and mobile bottom nav.
 *
 * Auth-gated: requires the dev "Demo Account" credentials provider (no OAuth
 * configured + a reachable DB), exactly like the tasks/habits specs. Runs in CI
 * against a seeded test database. See docs/E2E.md.
 *
 * Runs under both the `chromium` (desktop) and `mobile` (Pixel 7) projects; the
 * assertions branch on viewport so each shell variant is covered.
 */
test.describe("shell (Wave 1)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("global quick-create opens from a non-tasks page", async ({ page }) => {
    // /habits mounts no task editor of its own — proving the create modal is
    // truly global (CreateModalHost), not page-owned.
    await page.goto("/habits");

    const isMobile = (page.viewportSize()?.width ?? 1280) < 1024;

    if (isMobile) {
      // Center FAB in the bottom nav.
      await page.getByRole("button", { name: /créer une tâche/i }).click();
    } else {
      // Sidebar "Nouvelle tâche" CTA.
      await page
        .getByRole("button", { name: /nouvelle tâche/i })
        .first()
        .click();
    }

    await expect(
      page.getByRole("heading", { name: /nouvelle tâche/i }),
    ).toBeVisible();
  });

  test("command palette opens and can start task creation", async ({ page }) => {
    await page.goto("/home");

    // Global ⌘K / Ctrl+K.
    await page.keyboard.press("Control+k");
    await expect(
      page.getByPlaceholder(/rechercher une commande/i),
    ).toBeVisible();

    await page.getByText(/^Créer une tâche$/).click();
    await expect(
      page.getByRole("heading", { name: /nouvelle tâche/i }),
    ).toBeVisible();
  });

  test("right sidebar shows real sections on desktop", async ({ page }) => {
    test.skip(
      (page.viewportSize()?.width ?? 1280) < 1024,
      "right sidebar is desktop-only",
    );
    await page.goto("/home");

    await expect(page.getByText(/priorités du jour/i)).toBeVisible();
    await expect(page.getByText(/notes rapides/i)).toBeVisible();
  });

  test("mobile bottom nav renders the core destinations", async ({ page }) => {
    test.skip(
      (page.viewportSize()?.width ?? 1280) >= 1024,
      "bottom nav is mobile-only",
    );
    await page.goto("/home");

    const nav = page.locator("nav").filter({ hasText: /accueil/i });
    await expect(nav.getByText(/accueil/i)).toBeVisible();
    await expect(nav.getByText(/tâches/i)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /créer une tâche/i }),
    ).toBeVisible();
  });
});
