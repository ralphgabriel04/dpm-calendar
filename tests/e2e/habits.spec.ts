import { test, expect } from "@playwright/test";
import { login } from "./helpers";

/**
 * Wave 3A — Habits.
 *
 * Auth-gated (dev "Demo Account" provider + DB); runs in CI against a seeded
 * test database. The check/uncheck/streak test needs at least one seeded habit
 * and skips gracefully when none exists. See docs/E2E.md.
 *
 * Selectors (src/features/habits/components/HabitCard.tsx + habits/page.tsx):
 *   - Each habit is `div.group.rounded-lg`; the leading round <button> toggles
 *     today's completion (green + Check when complete).
 *   - The header "Aujourd'hui" StatCard shows "{completed}/{total}".
 */
test.describe("habits (Wave 3A)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto("/habits");
  });

  test("lists habits with the header + stat cards", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /^habitudes$/i }),
    ).toBeVisible();
    await expect(page.getByText("Aujourd'hui", { exact: true })).toBeVisible();
    await expect(page.getByText(/7 derniers jours/i)).toBeVisible();
  });

  test("opening 'Nouvelle habitude' shows the create modal", async ({ page }) => {
    await page.getByRole("button", { name: /nouvelle habitude/i }).first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("checking a habit updates today's count, unchecking reverts it", async ({
    page,
  }) => {
    const cards = page.locator("div.group.rounded-lg");
    const count = await cards.count();
    test.skip(count === 0, "no seeded habit for this user");

    // "Aujourd'hui" StatCard: value <p> is the sibling before the label <p>.
    const stat = page
      .getByText("Aujourd'hui", { exact: true })
      .locator("xpath=preceding-sibling::p[1]");
    const before = (await stat.textContent())?.trim() ?? "";

    const toggle = cards.first().getByRole("button").first();
    await toggle.click();
    await expect(stat).not.toHaveText(before);

    await toggle.click();
    await expect(stat).toHaveText(before);
  });
});
