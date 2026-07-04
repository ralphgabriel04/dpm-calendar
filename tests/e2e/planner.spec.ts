import { test, expect } from "@playwright/test";
import { login } from "./helpers";

/**
 * Wave 2 — Planner + Daily Planning smoke.
 *
 * Auth-gated (dev "Demo Account" provider + DB); runs in CI against a seeded
 * test database. See docs/E2E.md.
 */
test.describe("planner (Wave 2)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test("Planner focus panel prompts for a task", async ({ page }) => {
    await page.goto("/planner?focus=true");
    // With no task selected, the focus panel shows the selection prompt.
    await expect(
      page.getByText(/sélectionnez une tâche/i).first(),
    ).toBeVisible();
  });

  test("Daily Planning wizard advances from the welcome step", async ({
    page,
  }) => {
    await page.goto("/daily-planning");
    await expect(
      page.getByRole("heading", { name: /planification quotidienne/i }),
    ).toBeVisible();
    await page.getByRole("button", { name: /planifier demain/i }).click();
    await expect(
      page.getByRole("heading", { name: /que devez-vous faire demain/i }),
    ).toBeVisible();
  });
});
