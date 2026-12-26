import { expect, test, type Page } from "@playwright/test";
import { logIn, logOut, MINIMAL_PDF, PASSWORD, signUp, uniqueEmail } from "./helpers";

// One user walks through the whole account lifecycle, in order.
test.describe.configure({ mode: "serial" });

let page: Page;
let email: string;
const NEW_PASSWORD = "Changed-pass-456";

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  ({ email } = await signUp(page, "Lifecycle Tester", uniqueEmail("life")));
});

test.afterAll(async () => {
  await page.close();
});

test("profile keeps typed values on a validation error, then saves", async () => {
  await page.goto("/profile");
  await page.locator('input[name="name"]').fill("A");
  await page.locator('input[name="targetRole"]').fill("Senior Backend Engineer");
  await page.locator('textarea[name="jobDescription"]').fill("Build reliable payment APIs in Go and Postgres.");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Enter your full name.").first()).toBeVisible();
  await expect(page.locator('input[name="targetRole"]')).toHaveValue("Senior Backend Engineer");

  await page.locator('input[name="name"]').fill("Lifecycle Tester");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile saved.")).toBeVisible();

  await page.reload();
  await expect(page.locator('input[name="targetRole"]')).toHaveValue("Senior Backend Engineer");
});

test("resume upload rejects a disguised file and accepts a real PDF", async () => {
  await page.goto("/profile");
  const input = page.locator('input[name="resume"]');

  await input.setInputFiles({ name: "resume.pdf", mimeType: "application/pdf", buffer: Buffer.from("just some text, not a pdf") });
  await page.getByRole("button", { name: "Upload resume" }).click();
  await expect(page.getByText("Only PDF or DOCX files are supported.")).toBeVisible();

  await input.setInputFiles({ name: "resume.pdf", mimeType: "application/pdf", buffer: MINIMAL_PDF });
  await page.getByRole("button", { name: "Upload resume" }).click();
  await expect(page.getByText(/Resume uploaded/)).toBeVisible();
  await expect(page.locator('button[aria-label="Remove resume"]')).toBeVisible();
});

test("only the owner can download their resume", async ({ browser }) => {
  const own = await page.request.get("/api/resume");
  expect(own.status()).toBe(200);
  expect(own.headers()["content-type"]).toContain("application/pdf");

  const stranger = await browser.newPage();
  await signUp(stranger, "Someone Else");
  const theirs = await stranger.request.get("/api/resume");
  expect(theirs.status()).not.toBe(200);
  await stranger.close();
});

test("dashboard checklist reaches 100% once the profile is complete", async () => {
  await page.goto("/dashboard");
  await expect(page.getByText("100%").first()).toBeVisible();
});

test("sample interview opens its scorecard", async () => {
  await page.goto("/interviews");
  await page.getByText("Sample Co.").first().click();
  await expect(page).toHaveURL(/\/interviews\/.+/);
  await expect(page.getByText("82").first()).toBeVisible();
});

test("production build refuses demo checkout without Razorpay keys", async () => {
  await page.goto("/buy");
  await page.getByRole("button", { name: /buy|get|choose|pay/i }).first().click();
  await expect(page.getByText(/Payments are not configured yet/)).toBeVisible();
});

test("Windows app download stays locked until a purchase", async () => {
  await page.goto("/api/download/windows");
  await expect(page).toHaveURL(/\/buy\?download=locked/);
  await expect(page.getByText("Buy any credit pack to unlock the Windows app download.")).toBeVisible();
});

test("password change validates input, then works", async () => {
  await page.goto("/profile");
  const fill = async (current: string, next: string, confirm: string) => {
    await page.locator('input[name="current"]').fill(current);
    await page.locator('input[name="password"]').fill(next);
    await page.locator('input[name="confirm"]').fill(confirm);
    await page.getByRole("button", { name: "Update password" }).click();
  };
  await fill(PASSWORD, NEW_PASSWORD, "Something-else-789");
  await expect(page.getByText("New passwords do not match.")).toBeVisible();
  await fill("wrong-current-pass", NEW_PASSWORD, NEW_PASSWORD);
  await expect(page.getByText("Your current password is incorrect.")).toBeVisible();
  await fill(PASSWORD, NEW_PASSWORD, NEW_PASSWORD);
  await expect(page.getByText("Password updated.")).toBeVisible();

  await logOut(page);
  await logIn(page, email, PASSWORD);
  await expect(page.getByText("Incorrect email or password.")).toBeVisible();
  await logIn(page, email, NEW_PASSWORD);
  await expect(page).toHaveURL(/\/dashboard/);
});

test("account deletion requires DELETE and removes the account", async () => {
  await page.goto("/profile");
  await expect(page.getByRole("button", { name: "Permanently delete my account" })).toHaveCount(0);
  await page.locator('input[name="confirmDelete"]').fill("DELETE");
  await page.getByRole("button", { name: "Permanently delete my account" }).click();
  await expect(page).toHaveURL(/\/\?deleted=1/);

  await logIn(page, email, NEW_PASSWORD);
  await expect(page.getByText("Incorrect email or password.")).toBeVisible();
});
