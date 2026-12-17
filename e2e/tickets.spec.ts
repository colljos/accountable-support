import { expect, test } from "@playwright/test";

const rows = (page: import("@playwright/test").Page) => page.getByTestId("ticket-row");

test("lands on the ticket list with sample data", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/tickets/);
  await expect(page.getByRole("heading", { name: "Tickets" })).toBeVisible();
  await expect(page.getByText("150 tickets")).toBeVisible();
  await expect(rows(page).first()).toBeVisible();
});

test("search and filters narrow the list", async ({ page }) => {
  await page.goto("/tickets");
  await expect(page.getByText("150 tickets")).toBeVisible();

  await page.getByLabel("Search").fill("harbor");
  await expect(page.getByText("150 tickets")).toBeHidden();
  for (const row of await rows(page).all()) await expect(row).toContainText("Harbor & Pine");

  await page.getByLabel("Status").selectOption("Solved");
  await expect(page).toHaveURL(/status=Solved/);
  // The list reloads after the filter changes, so wait until every row shows the new status.
  await expect
    .poll(async () => (await rows(page).allTextContents()).every((text) => text.includes("Solved")))
    .toBe(true);

  await page.getByRole("button", { name: "Clear filters" }).first().click();
  await expect(page.getByText("150 tickets")).toBeVisible();

  await page.getByLabel("Assignee").selectOption("unassigned");
  await expect(rows(page).first()).toContainText("Unassigned");
});

test("sorting by a column orders the rows", async ({ page }) => {
  await page.goto("/tickets");
  await page.getByRole("button", { name: /Subject/ }).click();
  await expect(page).toHaveURL(/sort=subject/);
  await expect(page.locator("th[aria-sort='ascending']")).toContainText("Subject");
  // Retry until the list has finished reloading in the new order.
  await expect(async () => {
    const subjects = await page.locator("td.subject").allTextContents();
    expect(subjects.length).toBe(150);
    expect(subjects).toEqual([...subjects].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase())));
  }).toPass();
});

test("adds a ticket that is still there after a refresh", async ({ page }) => {
  await page.goto("/tickets");
  await page.getByRole("button", { name: "New ticket" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Organization", { exact: true }).selectOption({ label: "Northlight Dental" });
  await expect(dialog.getByLabel("Customer", { exact: true })).toContainText("Priya Nair");
  await dialog.getByLabel("Subject").fill("Reception tablet will not start");
  await dialog.getByLabel("What the customer wrote").fill("The tablet shows a black screen since this morning.");
  await dialog.getByLabel("Priority").selectOption("Urgent");
  await dialog.getByRole("button", { name: "Add ticket" }).click();

  await expect(page.getByRole("status")).toContainText("added");
  await expect(page.getByText("151 tickets")).toBeVisible();
  await expect(rows(page).first()).toContainText("Reception tablet will not start");
  await expect(rows(page).first()).toContainText("Priya Nair");
  await expect(rows(page).first()).toContainText("Urgent");

  await page.reload();
  await expect(rows(page).first()).toContainText("Reception tablet will not start");
});

test("the list shows SLA clocks and filters to breached tickets", async ({ page }) => {
  await page.goto("/tickets");
  await expect(rows(page).first().getByTestId("sla-summary")).toBeVisible();

  await page.getByLabel("SLA").selectOption("breached");
  await expect(page).toHaveURL(/sla=breached/);
  await expect(page.getByText("150 tickets")).toBeHidden();
  await expect(rows(page).first()).toBeVisible();
  // Retry until the list has finished reloading with the filter.
  await expect(async () => {
    const states = await rows(page).evaluateAll((els) =>
      els.map((el) => Boolean(el.querySelector('[data-state="breached"]'))),
    );
    expect(states.length).toBeGreaterThan(0);
    expect(states.every(Boolean)).toBe(true);
  }).toPass();
});
