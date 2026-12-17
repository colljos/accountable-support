import { expect, test } from "@playwright/test";

test("the customer rates a solved ticket and the rating shows in the list", async ({ page, request }) => {
  const { tickets } = await (await request.get("/api/tickets?status=Solved")).json();
  const ticket = tickets.find((t: { rating: unknown }) => t.rating === null);

  await page.goto(`/satisfaction/${ticket.number}`);
  await expect(page.getByRole("heading", { name: "How did we do?" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Tickets" })).toBeHidden();
  await page.getByRole("radio", { name: /^4/ }).click();
  await page.getByLabel("Comment").fill("Quick and friendly.");
  await page.getByRole("button", { name: "Send rating" }).click();
  await expect(page.getByRole("heading", { name: "Thank you for your feedback" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: "You have already rated this answer" })).toBeVisible();

  await page.goto(`/tickets?q=%23${ticket.number}`);
  await expect(page.getByTestId("ticket-row").first().getByLabel("Rated 4 out of 5")).toBeVisible();
});

test("an open ticket cannot be rated", async ({ page, request }) => {
  const { tickets } = await (await request.get("/api/tickets?status=Open")).json();
  await page.goto(`/satisfaction/${tickets[0].number}`);
  await expect(page.getByRole("heading", { name: "This ticket is not solved yet" })).toBeVisible();
});
