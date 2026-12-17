import { expect, test } from "@playwright/test";

test("opens a ticket from the list and shows its conversation", async ({ page }) => {
  await page.goto("/tickets");
  await page.getByTestId("ticket-row").first().getByRole("link").first().click();
  await expect(page).toHaveURL(/\/tickets\/\d+/);
  await expect(page.getByRole("heading", { level: 2, name: "Conversation" })).toBeVisible();
  await expect(page.getByTestId("timeline-customer").first()).toBeVisible();
});

test("replies, adds a note and changes the ticket, all kept after a refresh", async ({ page }) => {
  await page.goto("/tickets/1010");
  await page.getByLabel("Assignee").selectOption({ label: "Devon Rao" });
  await expect(page.getByText("Written as Devon Rao.")).toBeVisible();

  await page.getByRole("textbox").fill("We have restarted the booking sync.");
  await page.getByRole("button", { name: "Send reply" }).click();
  await expect(page.getByTestId("timeline-reply").last()).toContainText("restarted the booking sync");
  await expect(page.getByTestId("timeline-reply").last()).toContainText("Devon Rao");

  await page.getByRole("tab", { name: "Internal note" }).click();
  await page.getByRole("textbox").fill("Vendor says the fix ships Friday.");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByTestId("timeline-note").last()).toContainText("fix ships Friday");

  await page.getByLabel("Priority").selectOption("Urgent");
  await page.getByLabel("Status").selectOption("Waiting on customer");
  await expect(page.getByTestId("timeline-change").last()).toContainText("Waiting on customer");

  await page.reload();
  await expect(page.getByLabel("Priority")).toHaveValue("Urgent");
  await expect(page.getByLabel("Status")).toHaveValue("Waiting on customer");
  await expect(page.getByTestId("timeline-note").last()).toContainText("fix ships Friday");
});
