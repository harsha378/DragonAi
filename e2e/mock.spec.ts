import { expect, test } from "@playwright/test";
import { signUp } from "./helpers";

test("a mock interview gives help, feedback and a scorecard", async ({ browser }) => {
  // Its own network address, so this sign-up does not use up the limit shared by the other tests.
  const context = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": "10.0.0.3" } });
  const page = await context.newPage();
  await signUp(page, "Mock Student");
  await page.goto("/mock");
  await page.locator('input[name="role"]').fill("Java Developer");
  await page.getByRole("button", { name: /Start mock interview/ }).click();
  await expect(page).toHaveURL(/\/mock\/[a-z0-9]+$/);
  await expect(page.getByRole("heading", { name: "Practice question 1?" })).toBeVisible();
  const help = page.getByTestId("mock-help");
  await expect(help).toContainText("Mock answer to: Practice question 1?");

  await page.getByLabel("Your answer").fill("I build web services in Java.");
  const pause = page.getByRole("switch", { name: "Pause for Sharing" });
  await pause.click();
  await expect(page.getByRole("status")).toContainText("Assistant paused");
  await expect(help).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Practice question 1?" })).toHaveCount(0);
  await pause.click();
  await expect(page.getByLabel("Your answer")).toHaveValue("I build web services in Java.");

  await page.getByRole("radio", { name: "No help" }).click();
  await expect(help).toContainText("No help this time");
  await page.getByRole("button", { name: "Submit answer" }).click();
  await expect(page.getByText("70/100")).toBeVisible();
  await expect(page.getByText("Mock stronger answer.")).toBeVisible();

  await page.getByRole("button", { name: "Next question" }).click();
  await expect(page.getByRole("heading", { name: "Practice question 2?" })).toBeVisible();
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.getByText("0/100", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Finish and see scorecard" }).click();
  await expect(page).toHaveURL(/\/interviews\/[a-z0-9]+$/);
  await expect(page.getByText("35", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Mock summary: practise giving results.")).toBeVisible();
  await expect(page.getByText("Your answer").first()).toBeVisible();
  await context.close();
});
