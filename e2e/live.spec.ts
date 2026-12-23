import { expect, test, type Page } from "@playwright/test";
import { MINIMAL_PDF, signUp } from "./helpers";

const MOCK_AI = "http://localhost:3199";

// One user goes through a whole live session, in order.
test.describe.configure({ mode: "serial" });

let page: Page;
let sessionUrl: string;

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  await signUp(page, "Live Tester");
  // Give the AI something to ground answers in: a PDF resume and a job description.
  await page.goto("/profile");
  await page.locator('input[name="targetRole"]').fill("Backend Engineer");
  await page.locator('textarea[name="jobDescription"]').fill("Design and scale payment APIs.");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Profile saved.")).toBeVisible();
  await page.locator('input[name="resume"]').setInputFiles({ name: "resume.pdf", mimeType: "application/pdf", buffer: MINIMAL_PDF });
  await page.getByRole("button", { name: "Upload resume" }).click();
  await expect(page.getByText(/Resume uploaded/)).toBeVisible();
});

test.afterAll(async () => {
  await page.close();
});

test("live page shows the setup checklist", async () => {
  await page.goto("/live");
  await expect(page.getByRole("heading", { name: "Live session" })).toBeVisible();
  await expect(page.getByText("AI answers are switched on")).toBeVisible();
  await expect(page.getByText("Resume uploaded as PDF")).toBeVisible();
  await expect(page.locator('input[name="role"]')).toHaveValue("Backend Engineer");
});

test("starting a session uses one credit", async () => {
  await page.goto("/live");
  await page.locator('input[name="company"]').fill("Acme Corp");
  await page.getByRole("button", { name: /Start live session/ }).click();
  await expect(page).toHaveURL(/\/live\/[a-z0-9]+$/);
  sessionUrl = page.url();
  await expect(page.getByRole("heading", { name: "Acme Corp · Backend Engineer" })).toBeVisible();

  await page.goto("/dashboard");
  await expect(page.getByText("Credits available").locator("..").locator("..")).toContainText("0");
});

test("a typed question streams an answer grounded in the resume", async () => {
  await page.goto(sessionUrl);
  await page.getByPlaceholder(/Type a question/).fill("Tell me about a time you scaled a system");
  await page.getByRole("button", { name: "Ask" }).click();
  await expect(page.getByText("Mock answer to: Tell me about a time you scaled a system")).toBeVisible();

  // Check what the app actually sent to Claude.
  const last = await (await page.request.get(`${MOCK_AI}/__last`)).json();
  expect(last.body.model).toBe("claude-opus-5-6");
  expect(last.body.stream).toBe(true);
  expect(last.body.fallbacks).toBe("default");
  expect(last.body.output_config).toEqual({ effort: "low" });
  expect(last.headers["anthropic-beta"]).toContain("server-side-fallback-2026-07-01");
  const content = last.body.messages[0].content;
  expect(content[0].type).toBe("document");
  expect(content[0].source.media_type).toBe("application/pdf");
  expect(content.find((b: { cache_control?: unknown }) => b.cache_control)).toBeTruthy();
  expect(JSON.stringify(content)).toContain("Design and scale payment APIs.");
});

test("Alt+H hides and shows the answers", async () => {
  await page.goto(sessionUrl);
  await expect(page.getByText(/Mock answer to/).first()).toBeVisible();
  await page.keyboard.press("Alt+h");
  await expect(page.getByText("Answers hidden. Press Alt+H to show.")).toBeVisible();
  await expect(page.getByText(/Mock answer to/)).toHaveCount(0);
  await page.keyboard.press("Alt+h");
  await expect(page.getByText(/Mock answer to/).first()).toBeVisible();
});

test("speech-to-text falls back to the browser without a Deepgram key", async () => {
  const res = await page.request.get("/api/live/stt-token");
  expect(await res.json()).toEqual({ provider: "browser" });
});

test("other users cannot use someone else's session", async ({ browser }) => {
  const stranger = await browser.newPage();
  await signUp(stranger, "Not The Owner");
  const interviewId = sessionUrl.split("/").pop();
  const res = await stranger.request.post("/api/live/answer", { data: { interviewId, question: "What is your salary?" } });
  expect(res.status()).toBe(404);
  await stranger.goto(sessionUrl);
  await expect(stranger.getByText(/could not be found|404/i).first()).toBeVisible();
  await stranger.close();
});

test("starting another session without credits is refused", async () => {
  await page.goto("/live");
  await page.getByRole("button", { name: /Start live session/ }).click();
  await expect(page.getByText("You have no credits left. Buy credits to start a live session.")).toBeVisible();
});

test("ending the session saves the questions and answers", async () => {
  await page.goto(sessionUrl);
  await page.getByRole("button", { name: "End session" }).click();
  await expect(page).toHaveURL(/\/interviews\/[a-z0-9]+$/);
  await expect(page.getByText("Tell me about a time you scaled a system").first()).toBeVisible();
  await expect(page.getByText(/Mock answer to/).first()).toBeVisible();

  // An ended session can no longer be used.
  const interviewId = sessionUrl.split("/").pop();
  const res = await page.request.post("/api/live/answer", { data: { interviewId, question: "One more?" } });
  expect(res.status()).toBe(409);
});
