import { expect, test } from "@playwright/test";

test("the dashboard shows the charts for the sample data", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Ticket volume by week" }).locator("svg.recharts-surface").first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Median response time by priority" }).locator("svg.recharts-surface").first()).toBeVisible();
  await expect(page.getByRole("region", { name: "SLA breaches by week" }).locator("svg.recharts-surface").first()).toBeVisible();
  await expect(page.getByText("150", { exact: true })).toBeVisible();
});
