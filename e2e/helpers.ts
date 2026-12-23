import { expect, type Page } from "@playwright/test";

export const PASSWORD = "Test-pass-123";

export function uniqueEmail(tag = "user") {
  return `${tag}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@example.com`;
}

/** Creates a fresh account through the real sign-up form and waits for the dashboard. */
export async function signUp(page: Page, name = "Test User", email = uniqueEmail()) {
  await page.goto("/signup");
  await page.locator('input[name="name"]').fill(name);
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.getByRole("button", { name: "Create free account" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  return { name, email };
}

export async function logIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/login");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function logOut(page: Page) {
  await page.locator('button[aria-label="Sign out"]:visible').first().click();
  await expect(page).not.toHaveURL(/\/dashboard/);
}

/** Smallest valid PDF: enough for the server's magic-byte check. */
export const MINIMAL_PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n",
);
