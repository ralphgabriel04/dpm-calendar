import { test, expect } from "@playwright/test";

/**
 * Wave 7.2 — Signup smoke (`/signup`, public).
 *
 * No auth required. Reuses the shared AuthScreen with mode="signup": real
 * providers via getProviders(), consent to terms/privacy, cross-link to login.
 * There is no email/password account creation (no password on User) — in the
 * CI/demo env the credentials provider renders as the labelled demo flow. All
 * labels come from `auth.signup` / `auth.login`. See docs/E2E.md.
 */
test.describe("signup (Wave 7.2 — smoke)", () => {
  test("renders the create-account header", async ({ page }) => {
    await page.goto("/signup");
    await expect(
      page.getByRole("heading", { name: /créer votre compte/i }),
    ).toBeVisible();
  });

  test("shows consent with real legal links", async ({ page }) => {
    await page.goto("/signup");
    await expect(
      page.getByText(/en créant un compte, vous acceptez/i),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /politique de confidentialité/i }),
    ).toHaveAttribute("href", "/privacy");
  });

  test("cross-links back to login", async ({ page }) => {
    await page.goto("/signup");
    await expect(
      page.getByRole("link", { name: /se connecter/i }),
    ).toHaveAttribute("href", "/login");
  });

  test("demo flow is labelled as demo (no fake email/password creation)", async ({
    page,
  }) => {
    await page.goto("/signup");
    // In the demo env the credentials provider surfaces as the demo flow.
    await expect(page.getByText(/compte démo/i).first()).toBeVisible();
  });

  test("shows a clean error banner on ?error=", async ({ page }) => {
    await page.goto("/signup?error=OAuthAccountNotLinked");
    await expect(page.getByRole("alert")).toBeVisible();
  });
});
