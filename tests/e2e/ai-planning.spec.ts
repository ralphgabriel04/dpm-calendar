import { test, expect } from "@playwright/test";
import { login } from "./helpers";

/**
 * Wave 5D — AI Planning (heuristic scheduling assistant).
 *
 * Auth-gated (dev "Demo Account" provider + DB); runs in CI. No seed required
 * (empty states render). See docs/E2E.md.
 */
test.describe("ai-planning (Wave 5D)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto("/ai-planning");
  });

  test("renders the assistant header + main scenario + sections", async ({
    page,
  }) => {
    await expect(
      page.getByRole("heading", { name: /planification intelligente/i }),
    ).toBeVisible();
    // Main scenario reused from PlanMyDay.
    await expect(page.getByText(/planifier ma journée/i)).toBeVisible();
    await expect(page.getByText(/^suggestions$/i)).toBeVisible();
    await expect(page.getByText(/blocs focus/i)).toBeVisible();
  });

  test("does not claim real AI/LLM generation", async ({ page }) => {
    await expect(page.getByText(/heuristiques réelles/i)).toBeVisible();
  });

  test("exposes the full backend surface (Wave 5D.1)", async ({ page }) => {
    await expect(page.getByText(/réorganiser après un imprévu/i)).toBeVisible();
    await expect(page.getByText(/meilleurs créneaux/i)).toBeVisible();
    await expect(page.getByText(/estimation calibrée/i)).toBeVisible();
    await expect(page.getByText(/créer un bloc focus/i)).toBeVisible();
  });
});
