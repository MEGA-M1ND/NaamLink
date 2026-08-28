import { expect, test } from "@playwright/test";

test("landing page begins the guided synthetic demo", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /NaamLink/ })).toBeVisible();
  await expect(page.getByText("Different names. One verified identity.")).toBeVisible();
  await page.getByRole("button", { name: /Start guided demo/ }).click();
  await expect(page.getByRole("heading", { name: "Your connected documents" })).toBeVisible();
  await expect(page.getByText("XXXX-XXXX-4821")).toBeVisible();
  await expect(page.getByText("P KARTHIK", { exact: true })).toBeVisible();
});

test("ambiguous initials are visibly routed to human review", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Application" }).click();
  const citizenDegreeRow = page.locator(".relationship").filter({ hasText: "P KARTHIK" });
  await expect(citizenDegreeRow).toContainText("ambiguous initial");
  await expect(citizenDegreeRow).toContainText("Review");
  await page.getByLabel(/I declare/).check();
  await page.getByRole("button", { name: /Submit 5 relationships/ }).click();
  await page.getByRole("button", { name: "Continue as officer" }).click();
  const officerDegreeRow = page.locator(".relationship").filter({ hasText: "P KARTHIK" });
  await expect(officerDegreeRow).toContainText("Required evidence chain satisfied");
  await expect(officerDegreeRow).toContainText("Similarity cannot resolve");
});

test("two simultaneous incognito sessions keep their demo state isolated", async ({ browser }) => {
  const contextA = await browser.newContext();
  const contextB = await browser.newContext();
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();
  await Promise.all([pageA.goto("/"), pageB.goto("/")]);
  await Promise.all([
    expect(pageA.getByRole("heading", { name: /NaamLink/ })).toBeVisible(),
    expect(pageB.getByRole("heading", { name: /NaamLink/ })).toBeVisible()
  ]);
  await pageA.getByRole("button", { name: "Application" }).click();
  await pageA.getByLabel(/I declare/).check();
  await pageA.getByRole("button", { name: /Submit 5 relationships/ }).click();
  await expect(pageA.getByText("Application awaiting officer review")).toBeVisible();
  await pageB.getByRole("button", { name: "Application" }).click();
  await expect(pageB.getByRole("heading", { name: "Required declaration" })).toBeVisible();
  await expect(pageB.getByRole("button", { name: /Submit 5 relationships/ })).toBeDisabled();
  await Promise.all([contextA.close(), contextB.close()]);
});

test("mobile layout, labelled controls, and IST timestamps remain usable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Start guided demo" })).toBeVisible();
  await expect(page.getByLabel("Demo role switcher")).toHaveValue("citizen");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.getByRole("button", { name: "My documents" }).click();
  await expect(page.locator("time").first()).toHaveText("26 Aug 2026, 4:00 pm IST");
});

test("an expired or cleared browser session is safely reinitialized", async ({ page, context }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Application" }).click();
  await context.clearCookies();
  await page.getByLabel(/I declare/).click();
  await expect(page.getByRole("status")).toHaveText("Your demo session expired and was safely reset. Please retry the action.");
  await expect(page.getByRole("heading", { name: "Required declaration" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Submit 5 relationships/ })).toBeDisabled();
});
