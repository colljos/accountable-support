import { expect, test } from "@playwright/test";

test("the knowledge base lists, searches and opens articles", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Knowledge base" }).click();
  await expect(page).toHaveURL(/\/knowledge/);
  await expect(page.getByText("15 articles")).toBeVisible();

  await page.getByLabel("Search").fill("double bookings");
  await expect(page).toHaveURL(/q=double/);
  await expect(page.getByTestId("article-card").first()).toContainText("double bookings");

  await page.getByTestId("article-card").first().click();
  await expect(page.getByRole("heading", { name: "Fixing double bookings" })).toBeVisible();
  await expect(page.getByTestId("linked-ticket").first()).toBeVisible();
});

test("an article can be written and edited, and is kept after a refresh", async ({ page }) => {
  await page.goto("/knowledge");
  await page.getByRole("button", { name: "New article" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill("Resetting the card reader");
  await dialog.getByLabel("Category").fill("Online ordering");
  await dialog.getByLabel("Article").fill("Hold the power button for ten seconds.");
  await dialog.getByRole("button", { name: "Add article" }).click();
  await expect(page.getByRole("heading", { name: "Resetting the card reader" })).toBeVisible();

  await page.getByRole("button", { name: "Edit" }).click();
  await page.getByRole("textbox", { name: "Article" }).fill("Hold the power button for fifteen seconds.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.reload();
  await expect(page.getByText("fifteen seconds")).toBeVisible();
});

test("an article can be linked from a ticket and shows on the article", async ({ page }) => {
  await page.goto("/tickets");
  await page.getByTestId("ticket-row").first().getByRole("link").first().click();
  const section = page.getByRole("region", { name: "Knowledge base articles" });
  await section.getByRole("button", { name: "Link an article" }).click();
  await section.getByLabel("Search articles").fill("Writing a good reply");
  await section.getByRole("button", { name: "Link Writing a good reply" }).click();
  await expect(section.getByTestId("ticket-article")).toContainText("Writing a good reply");

  await page.reload();
  await section.getByRole("link", { name: "Writing a good reply" }).click();
  await expect(page.getByTestId("linked-ticket").first()).toBeVisible();
});
