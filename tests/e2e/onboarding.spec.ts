import { test, expect } from "@playwright/test";
import { login } from "./helpers";

/**
 * Wave 7.3b — Onboarding wizard smoke (`/onboarding`).
 *
 * Auth-gated (dev "Demo Account" provider + DB). The (auth) layout only requires
 * a session, so the wizard is reachable regardless of onboarding state. These
 * checks stop short of the final completion mutation (which writes real prefs) —
 * they cover rendering, per-step validation and navigation. All labels come from
 * the `onboarding` i18n namespace. See docs/E2E.md.
 */
test.describe("onboarding (Wave 7.3b — smoke)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto("/onboarding");
  });

  test("renders the language step + progress", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /quelle langue préférez-vous/i }),
    ).toBeVisible();
    await expect(page.getByText(/étape 1 sur 9/i)).toBeVisible();
  });

  test("role step requires a choice before continuing", async ({ page }) => {
    // language -> role
    await page.getByRole("button", { name: /^suivant$/i }).click();
    await expect(
      page.getByRole("heading", { name: /quel est votre rôle/i }),
    ).toBeVisible();

    // Next without a role selection shows the validation hint and stays put.
    await page.getByRole("button", { name: /^suivant$/i }).click();
    await expect(page.getByText(/veuillez faire un choix/i)).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /quel est votre rôle/i }),
    ).toBeVisible();

    // Pick a role, then advancing works.
    await page.getByRole("button", { name: /indépendant/i }).click();
    await page.getByRole("button", { name: /^suivant$/i }).click();
    await expect(
      page.getByRole("heading", { name: /quels sont vos objectifs/i }),
    ).toBeVisible();
  });

  test("skip setup action is present", async ({ page }) => {
    await expect(
      page.getByRole("button", { name: /passer la configuration/i }),
    ).toBeVisible();
  });
});
