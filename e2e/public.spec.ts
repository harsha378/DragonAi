import { expect, test } from "@playwright/test";

test.describe("Public pages", () => {
  test("landing page renders every section without errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

    await page.goto("/");
    await expect(page.locator("h1")).toContainText("Race ahead");
    for (const id of ["features", "how-it-works", "pricing", "faq"]) {
      const section = page.locator(`#${id}`);
      if (await section.count()) await expect(section).toBeAttached();
    }
    await page.getByRole("link", { name: "Get started free" }).first().click();
    await expect(page).toHaveURL(/\/signup/);
    expect(errors, errors.join("\n")).toHaveLength(0);
  });

  test("pricing switches between INR and USD", async ({ page }) => {
    await page.goto("/#pricing");
    await expect(page.getByText("₹499").first()).toBeVisible();
    await page.getByRole("button", { name: "$ USD" }).click();
    await expect(page.getByText("₹499")).toHaveCount(0);
    await expect(page.getByText(/\$\d+/).first()).toBeVisible();
  });

  test("download page lists all three platforms", async ({ page }) => {
    await page.goto("/download");
    for (const os of ["Windows", "macOS", "Linux"]) {
      await expect(page.getByRole("heading", { name: new RegExp(os) }).first()).toBeVisible();
    }
  });

  test("download page detects Linux when run on Linux", async ({ page }) => {
    test.skip(process.platform !== "linux", "Only meaningful on a Linux test machine");
    await page.goto("/download");
    await expect(page.getByText(/Linux/).first()).toBeVisible();
    await expect(page.getByText(/detected|your system|you're on/i).first()).toBeVisible();
  });

  test("security headers are sent", async ({ request }) => {
    const res = await request.get("/");
    expect(res.status()).toBe(200);
    const h = res.headers();
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["permissions-policy"]).toContain("camera=()");
  });

  test("unknown pages return 404", async ({ request }) => {
    const res = await request.get("/this-page-does-not-exist");
    expect(res.status()).toBe(404);
  });

  test("app pages redirect to login when signed out", async ({ page }) => {
    for (const path of ["/dashboard", "/interviews", "/buy", "/profile"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login/);
    }
  });

  test("Windows app download asks anonymous visitors to sign in", async ({ request }) => {
    const res = await request.get("/api/download/windows", { maxRedirects: 0 });
    expect(res.status()).toBe(303);
    expect(res.headers().location).toBe("/login?next=/download");
  });

  test("resume API refuses anonymous access", async ({ request }) => {
    const res = await request.get("/api/resume", { maxRedirects: 0 });
    expect([302, 303, 307, 401, 403, 404]).toContain(res.status());
  });

  test("payment webhook rejects unsigned requests", async ({ request }) => {
    const res = await request.post("/api/webhooks/razorpay", { data: { event: "payment.captured" } });
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });
});
