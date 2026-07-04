import { test, expect } from "@playwright/test";

/**
 * Wave 8b — Public meeting-poll page (`/poll/{token}`).
 *
 * PUBLIC (no auth): consumes `sharing.getPoll` + `sharing.votePoll`. With no
 * seed we exercise the unavailable-token path (NOT_FOUND → finalized/invalid)
 * and the public chrome. All labels come from the `poll` i18n namespace. See
 * docs/E2E.md.
 */
test.describe("public poll (Wave 8b — smoke)", () => {
  test("is publicly reachable (no login redirect)", async ({ page }) => {
    await page.goto("/poll/definitely-not-a-real-token");
    await expect(page).toHaveURL(/\/poll\//);
    await expect(page.getByText(/sondage via dpm calendar/i)).toBeVisible();
  });

  test("shows an unavailable message for an unknown/finalized token", async ({
    page,
  }) => {
    await page.goto("/poll/definitely-not-a-real-token");
    await expect(
      page.getByRole("heading", { name: /sondage indisponible/i }),
    ).toBeVisible();
  });
});
