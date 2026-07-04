import { test, expect } from "@playwright/test";
import { login } from "./helpers";

/**
 * Wave 5F.2 — Eisenhower Matrix re-skin smoke.
 *
 * Auth-gated (dev "Demo Account" provider + DB); runs in CI. No seed required:
 * asserts the header renders and one content surface is reached — either the
 * page-level empty state (no active tasks) or the four quadrants. Loading /
 * empty / error / retry branches live in matrix/page.tsx; per-quadrant empty
 * states live in EisenhowerMatrix.tsx. See docs/E2E.md.
 */
test.describe("matrix (Wave 5F.2 — smoke)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto("/matrix");
  });

  test("renders the Matrix header", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /^matrice eisenhower$/i }),
    ).toBeVisible();
  });

  test("new task action is present", async ({ page }) => {
    await expect(
      page.getByRole("button", { name: /nouvelle tâche/i }).first(),
    ).toBeVisible();
  });

  test("reaches a content surface (quadrants or empty state)", async ({
    page,
  }) => {
    // Either the four quadrants render, or the page-level empty state does.
    const quadrant = page.getByText(
      /urgent & important|important mais pas urgent/i,
    );
    const emptyState = page.getByText(/aucune tâche à prioriser/i);
    await expect(quadrant.first().or(emptyState.first())).toBeVisible();
  });
});
