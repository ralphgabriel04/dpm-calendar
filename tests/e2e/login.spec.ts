import { test, expect } from "@playwright/test";

/**
 * Wave 7.1 — Login re-skin smoke (`/login`, public).
 *
 * No auth required. In CI (no OAuth env) only the demo credentials provider is
 * configured, so `getProviders()` yields the email form. All labels come from
 * the `auth.login` i18n namespace. The shared login() helper depends on the
 * `#email` field + "Continuer avec l'email" button kept here. See docs/E2E.md.
 */
test.describe("login (Wave 7.1 — smoke)", () => {
  test("renders the welcome header", async ({ page }) => {
    await page.goto("/login");
    await expect(
      page.getByRole("heading", { name: /bienvenue/i }),
    ).toBeVisible();
  });

  test("email sign-in form is present (demo env)", async ({ page }) => {
    await page.goto("/login");
    // getProviders() resolves client-side; the field appears once loaded.
    await expect(page.locator("#email")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /continuer avec l'email/i }),
    ).toBeVisible();
  });

  test("links to signup and legal pages", async ({ page }) => {
    await page.goto("/login");
    await expect(
      page.getByRole("link", { name: /créer un compte/i }),
    ).toHaveAttribute("href", "/signup");
    await expect(
      page.getByRole("link", { name: /conditions d'utilisation/i }),
    ).toBeVisible();
  });

  test("shows a clean error banner on ?error=", async ({ page }) => {
    await page.goto("/login?error=CredentialsSignin");
    await expect(page.getByRole("alert")).toBeVisible();
  });
});
