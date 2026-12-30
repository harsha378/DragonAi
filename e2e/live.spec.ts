import { expect, test, type Page } from "@playwright/test";
import { MINIMAL_PDF, signUp } from "./helpers";

const MOCK_AI = "http://localhost:3199";

// One user goes through a whole live session, in order.
test.describe.configure({ mode: "serial" });

let page: Page;
let sessionUrl: string;
let ownQuestionId: string;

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
  await expect(page.getByText(/^(3h 0m|2h 5\dm) left$/)).toBeVisible();

  await page.goto("/dashboard");
  await expect(page.getByText("Credits available").locator("..").locator("..")).toContainText("0");
});

test("a typed question streams an answer grounded in the resume", async () => {
  await page.goto(sessionUrl);
  await page.getByPlaceholder(/Type a question/).fill("Tell me about a time you scaled a system");
  const answered = page.waitForResponse((r) => r.url().endsWith("/api/live/answer"));
  await page.getByRole("button", { name: "Ask" }).click();
  await expect(page.getByText("Mock answer to: Tell me about a time you scaled a system")).toBeVisible();

  // Check what the app actually sent to Claude.
  ownQuestionId = (await answered).headers()["x-question-id"];
  expect(ownQuestionId).toBeTruthy();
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

test("speech-to-text falls back to the browser without a OpenAI key", async () => {
  const res = await page.request.get("/api/live/stt-token");
  expect(await res.json()).toEqual({ provider: "browser" });
});

test("meeting audio explains that it needs OpenAI", async () => {
  await page.goto(sessionUrl);
  await page.getByRole("radio", { name: "Meeting audio" }).click();
  await page.getByRole("button", { name: "Start listening" }).click();
  await expect(page.getByText(/Listening to a meeting needs OpenAI/)).toBeVisible();
});

test("a question heard in any meeting app is answered in the floating panel", async ({ browser }) => {
  // Stand-ins for Chrome's share picker and OpenAI; the audio is a silent generated track.
  const context = await browser.newContext({ storageState: await page.context().storageState() });
  const p = await context.newPage();
  await p.route("**/api/live/stt-token", (r) => r.fulfill({ json: { provider: "openai", token: "test-token" } }));
  let sockets = 0;
  await p.routeWebSocket(/api\.openai\.com/, (ws) => {
    // The meeting connects first, then the candidate's own microphone.
    const mine = ++sockets === 2;
    let sent = false;
    ws.onMessage((m) => {
      // Reply only once real recorded audio arrives.
      if (sent || typeof m !== "string" || !m.includes("input_audio_buffer.append")) return;
      sent = true;
      const say = (transcript: string) => ws.send(JSON.stringify({ type: "conversation.item.input_audio_transcription.completed", item_id: `i${Math.random()}`, transcript }));
      if (!mine) return say("Why do you want this job?");
      setTimeout(() => say("I enjoy solving payment problems."), 1000);
      setTimeout(() => say("And I like your team."), 1300);
    });
  });
  await p.addInitScript(() => {
    navigator.mediaDevices.getDisplayMedia = async (options) => {
      if (options) (window as unknown as { captureOptions: unknown }).captureOptions = options;
      const ctx = new AudioContext();
      const out = ctx.createMediaStreamDestination();
      const osc = ctx.createOscillator();
      osc.connect(out);
      osc.start();
      return out.stream;
    };
    navigator.mediaDevices.getUserMedia = () => navigator.mediaDevices.getDisplayMedia();
  });
  await p.goto(sessionUrl);

  const toggle = p.getByRole("switch", { name: "Floating answers" });
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await p.getByRole("radio", { name: "Meeting audio" }).click();
  const spokenSaved = Promise.all(["payment problems", "your team"].map((words) => p.waitForResponse((r) => r.url().endsWith("/api/live/spoken") && r.ok() && r.request().postData()!.includes(words))));
  await p.getByRole("button", { name: "Start listening" }).click();

  const panelText = () =>
    p.evaluate(() => (window as unknown as { documentPictureInPicture: { window: Window | null } }).documentPictureInPicture.window?.document.body.innerText ?? "");
  await expect.poll(panelText).toContain("Mock answer to: Why do you want this job?");
  expect(await p.evaluate(() => (window as unknown as { captureOptions: { systemAudio: string } }).captureOptions.systemAudio)).toBe("include");

  await spokenSaved;

  await p.keyboard.press("Alt+h");
  await expect.poll(panelText).toContain("Answers hidden.");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await context.close();
});

test("Pause for Sharing stops everything, survives a reload, and resumes", async () => {
  await page.goto(sessionUrl);
  const pause = page.getByRole("switch", { name: "Pause for Sharing" });
  await expect(page.getByRole("status")).toContainText("Assistant active");
  await page.getByRole("checkbox", { name: "Auto-answer" }).uncheck();
  await page.getByRole("switch", { name: "Floating answers" }).click();
  const panelOpen = () => page.evaluate(() => Boolean((window as unknown as { documentPictureInPicture: { window: Window | null } }).documentPictureInPicture.window));
  await expect.poll(panelOpen).toBe(true);

  // Pause while an answer is still on its way: the request is cancelled.
  await page.route("**/api/live/answer", () => {}); // never replies
  await page.getByPlaceholder(/Type a question/).fill("What is a deadlock?");
  const cancelled = page.waitForEvent("requestfailed", (r) => r.url().endsWith("/api/live/answer"));
  await page.getByRole("button", { name: "Ask" }).click();
  await pause.click();
  await cancelled;
  await expect(page.getByRole("status")).toContainText("Assistant paused");
  await expect.poll(panelOpen).toBe(false);
  await expect(page.getByText(/Mock answer to/)).toHaveCount(0);

  let asked = 0;
  page.on("request", (r) => void (r.url().endsWith("/api/live/answer") && asked++));
  await page.keyboard.press("Alt+a");
  await page.reload();
  await expect(page.getByRole("status")).toContainText("Assistant paused");
  await page.keyboard.press("Alt+a");
  expect(asked).toBe(0);

  await page.unroute("**/api/live/answer");
  await pause.click();
  await expect(page.getByRole("status")).toContainText("Assistant active");
  await expect(page.getByText(/Mock answer to/).first()).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Auto-answer" })).not.toBeChecked();
});

test("other users cannot use someone else's session", async ({ browser }) => {
  const stranger = await browser.newPage();
  await signUp(stranger, "Not The Owner");
  const interviewId = sessionUrl.split("/").pop();
  const res = await stranger.request.post("/api/live/answer", { data: { interviewId, question: "What is your salary?" } });
  expect(res.status()).toBe(404);
  expect((await stranger.request.post("/api/live/spoken", { data: { questionId: ownQuestionId, text: "Not mine" } })).status()).toBe(404);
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

  await expect(page.getByText("What you said")).toBeVisible();
  await expect(page.getByText("I enjoy solving payment problems. And I like your team.")).toBeVisible();

  // The profile keeps the questions and the candidate's own answers.
  await page.goto("/profile");
  await page.getByText(/Acme Corp · Backend Engineer/).click();
  await expect(page.getByText(/Why do you want this job\?/)).toBeVisible();
  await expect(page.getByText("I enjoy solving payment problems. And I like your team.")).toBeVisible();

  // An ended session can no longer be used.
  const interviewId = sessionUrl.split("/").pop();
  const res = await page.request.post("/api/live/answer", { data: { interviewId, question: "One more?" } });
  expect(res.status()).toBe(409);
});
