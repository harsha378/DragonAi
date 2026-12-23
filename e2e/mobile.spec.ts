import { expect, test, type Page } from "@playwright/test";
import { signUp } from "./helpers";

/** Elements that stick out past the right edge and are not clipped by a scroll/overflow container. */
async function overflowing(page: Page) {
  // On phones, content wider than the screen makes the browser widen the whole layout
  // (innerWidth grows past screen.width) and the page slides sideways.
  const layout = await page.evaluate(() => ({ inner: innerWidth, screen: screen.width }));
  if (layout.inner > layout.screen + 1) return [`layout is ${layout.inner}px wide on a ${layout.screen}px screen`];
  return page.evaluate(() =>
    [...document.querySelectorAll("body *")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width || r.right <= innerWidth + 1 || getComputedStyle(el).position === "fixed") return false;
        for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
          if (getComputedStyle(a).overflowX !== "visible" && a.getBoundingClientRect().right <= innerWidth + 1) return false;
        }
        return true;
      })
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 50)}`)
      .slice(0, 5),
  );
}

test.describe("Mobile", () => {
  test("public pages fit the screen", async ({ page }) => {
    for (const path of ["/", "/download", "/login", "/signup", "/forgot-password"]) {
      await page.goto(path);
      expect(await overflowing(page), path).toEqual([]);
    }
  });

  test("menu opens and navigates", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("link", { name: "Pricing" }).last().click();
    await expect(page).toHaveURL(/#pricing/);
  });

  test("app pages fit the screen", async ({ page }) => {
    await signUp(page, "Mobile Tester");
    for (const path of ["/dashboard", "/interviews", "/buy", "/profile"]) {
      await page.goto(path);
      expect(await overflowing(page), path).toEqual([]);
    }
  });
});
