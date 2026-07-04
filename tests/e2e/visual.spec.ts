import { test, expect } from "@playwright/test";
import { login } from "./helpers";

/**
 * Wave 8d — visual/smoke sweep of the key routes.
 *
 * Captures a full-page screenshot per route so regressions are visible in CI
 * artifacts. Public routes render without auth; dashboard routes sign in via the
 * demo provider first. These are best-effort renders (no content assertions) —
 * the per-feature specs own behavioural checks. Runs in CI (blocked locally by
 * the OneDrive `errno -4094` dev-server issue). See docs/E2E.md.
 */

const PUBLIC_ROUTES: { name: string; path: string }[] = [
  { name: "login", path: "/login" },
  { name: "signup", path: "/signup" },
  { name: "shared-invalid", path: "/shared/smoke-token" },
  { name: "poll-invalid", path: "/poll/smoke-token" },
];

const APP_ROUTES: { name: string; path: string }[] = [
  { name: "home", path: "/home" },
  { name: "calendar", path: "/calendar" },
  { name: "tasks", path: "/tasks" },
  { name: "matrix", path: "/matrix" },
  { name: "habits", path: "/habits" },
  { name: "goals", path: "/goals" },
  { name: "planner", path: "/planner" },
  { name: "notifications", path: "/notifications" },
  { name: "automations", path: "/automations" },
  { name: "sync", path: "/sync" },
  { name: "ai-planning", path: "/ai-planning" },
  { name: "collaboration", path: "/collaboration" },
  { name: "settings", path: "/settings" },
  { name: "settings-privacy", path: "/settings/privacy" },
  { name: "billing", path: "/billing" },
  { name: "resources", path: "/resources" },
  { name: "onboarding", path: "/onboarding" },
];

async function snapshot(page: import("@playwright/test").Page, name: string) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.screenshot({
    path: `test-results/visual/${name}.png`,
    fullPage: true,
  });
}

test.describe("visual smoke — public", () => {
  for (const route of PUBLIC_ROUTES) {
    test(`renders ${route.name}`, async ({ page }) => {
      await page.goto(route.path);
      await expect(page.locator("body")).toBeVisible();
      await snapshot(page, route.name);
    });
  }
});

test.describe("visual smoke — app (authenticated)", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  for (const route of APP_ROUTES) {
    test(`renders ${route.name}`, async ({ page }) => {
      await page.goto(route.path);
      await expect(page.locator("body")).toBeVisible();
      await snapshot(page, route.name);
    });
  }
});
