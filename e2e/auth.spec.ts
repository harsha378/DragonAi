import { expect, test } from "@playwright/test";
import { logIn, logOut, PASSWORD, signUp, uniqueEmail } from "./helpers";

test.describe("Authentication", () => {
  test("sign up creates an account and greets the user", async ({ page }) => {
    await signUp(page, "Asha Verma");
    await expect(page.getByText("Hey Asha, ready to race ahead?")).toBeVisible();
    // New accounts get one free credit and a sample interview.
    await expect(page.getByText("Sample Co.").first()).toBeVisible();
  });

  test("sign up rejects a duplicate email and keeps the typed values", async ({ page, browser }) => {
    const { email } = await signUp(page, "First Person");

    const fresh = await browser.newPage();
    await fresh.goto("/signup");
    await fresh.locator('input[name="name"]').fill("Second Person");
    await fresh.locator('input[name="email"]').fill(email);
    await fresh.locator('input[name="password"]').fill(PASSWORD);
    await fresh.getByRole("button", { name: "Create free account" }).click();
    await expect(fresh.getByText("An account with this email already exists.")).toBeVisible();
    await expect(fresh.locator('input[name="name"]')).toHaveValue("Second Person");
    await expect(fresh).toHaveURL(/\/signup/);
    await fresh.close();
  });

  test("sign up validates the name on the server", async ({ page }) => {
    await page.goto("/signup");
    await page.locator('input[name="name"]').fill("A");
    await page.locator('input[name="email"]').fill(uniqueEmail("short"));
    await page.locator('input[name="password"]').fill(PASSWORD);
    await page.getByRole("button", { name: "Create free account" }).click();
    await expect(page.getByText("Enter your full name.").first()).toBeVisible();
  });

  test("log out, wrong password, then log in returns to the requested page", async ({ page }) => {
    const { email } = await signUp(page);
    await logOut(page);

    await logIn(page, email, "not-the-password");
    await expect(page.getByText("Incorrect email or password.")).toBeVisible();

    await page.goto("/profile");
    await expect(page).toHaveURL(/\/login\?.*next=%2Fprofile|\/login\?.*next=\/profile/);
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/profile/);
  });

  test("login ignores off-site redirect targets", async ({ page }) => {
    const { email } = await signUp(page);
    await logOut(page);
    await page.goto("/login?next=https://evil.example.com");
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/localhost:3100\/dashboard/);
  });

  test("forgot password never reveals whether an account exists", async ({ page }) => {
    await page.goto("/forgot-password");
    await page.locator('input[name="email"]').fill(uniqueEmail("nobody"));
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.getByText(/If an account exists for that email/)).toBeVisible();
  });

  test("reset link with a bogus token is refused", async ({ page }) => {
    await page.goto("/reset-password?token=bogus-token");
    const pw = page.locator('input[name="password"]');
    if (await pw.count()) {
      await pw.fill("Another-pass-123");
      await page.locator('input[name="confirm"]').fill("Another-pass-123");
      await page.getByRole("button", { name: "Set new password" }).click();
    }
    await expect(page.getByText(/invalid or has expired/i).first()).toBeVisible();
  });
});
