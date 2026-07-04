import { test, expect } from "@playwright/test";
import { login } from "./helpers";

/**
 * Wave 6.4 — Resources hub smoke (`/resources`).
 *
 * Auth-gated (dev "Demo Account" provider + DB); runs in CI. Fully static i18n
 * content (no backend): guides linking to real routes, use cases, a searchable
 * FAQ, and configurable docs/support links. Labels come from the `resources`
 * i18n namespace. See docs/E2E.md.
 */
test.describe("resources (Wave 6.4 — smoke)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto("/resources");
  });

  test("renders the Resources header + sections", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /ressources & aide/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /guides & raccourcis/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /questions fréquentes/i }),
    ).toBeVisible();
  });

  test("guide cards link to real routes", async ({ page }) => {
    // The Calendar guide links to the real /calendar route.
    const calendarGuide = page.getByRole("link", { name: /calendrier/i }).first();
    await expect(calendarGuide).toHaveAttribute("href", "/calendar");
  });

  test("client-side search filters content", async ({ page }) => {
    await page
      .getByPlaceholder(/rechercher une fonctionnalité/i)
      .fill("zzzznotathing");
    await expect(page.getByText(/aucun résultat/i)).toBeVisible();
  });

  test("support section exposes real doc + mailto links", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /documentation & support/i }),
    ).toBeVisible();
    const mailto = page.getByRole("link", { name: /envoyer un email/i });
    await expect(mailto).toHaveAttribute("href", /^mailto:/);
  });
});
