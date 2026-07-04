import { test, expect } from "@playwright/test";
import { login, uniqueSuffix } from "./helpers";

/**
 * Wave 4.1 — Calendar shell + views.
 *
 * Auth-gated (dev "Demo Account" provider + DB); runs in CI against a seeded
 * test database. Covers the toolbar, view switching and date navigation. See
 * docs/E2E.md.
 *
 * The view toggle buttons carry a `title` (Jour/Semaine/Mois/Agenda/Timeline/
 * Charge); "Semaine" is the default view.
 */
test.describe("calendar (Wave 4.1)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto("/calendar");
  });

  test("renders the toolbar with view toggle + today", async ({ page }) => {
    await expect(page.getByTitle("Semaine", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /aujourd'hui/i }).first(),
    ).toBeVisible();
  });

  test("switching views does not break the shell", async ({ page }) => {
    for (const view of ["Mois", "Agenda", "Charge", "Semaine"]) {
      await page.getByTitle(view, { exact: true }).click();
      // Toolbar (view toggle) remains — the shell survived the view swap.
      await expect(page.getByTitle(view, { exact: true })).toBeVisible();
    }
  });

  test("date navigation (today) works", async ({ page }) => {
    await page.getByRole("button", { name: /aujourd'hui/i }).first().click();
    // Still on the calendar with the toolbar present.
    await expect(page.getByTitle("Semaine", { exact: true })).toBeVisible();
  });

  test("unscheduled tasks panel is present on desktop (Wave 4.2)", async ({
    page,
  }) => {
    test.skip(
      (page.viewportSize()?.width ?? 1280) < 1024,
      "side panels are desktop-only",
    );
    await expect(page.getByText(/tâches à planifier/i)).toBeVisible();
  });

  test("create an event from the mobile toolbar (event.create) — Wave 4.3", async ({
    page,
  }) => {
    // The toolbar "Nouvel événement" button is mobile-only (lg:hidden).
    test.skip(
      (page.viewportSize()?.width ?? 1280) >= 1024,
      "toolbar create button is mobile-only",
    );
    await page.getByRole("button", { name: /nouvel événement/i }).click();

    const titleInput = page.getByPlaceholder(/ajouter un titre/i);
    await expect(titleInput).toBeVisible();
    await titleInput.fill(`E2E ${uniqueSuffix()}`);

    await page.getByRole("button", { name: /^creer$/i }).click();
    // The panel closes on a successful create.
    await expect(titleInput).toBeHidden();
  });
});
