import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { _electron, expect, test } from "@playwright/test";
import { signUp } from "./helpers";

// Runs the real desktop app from desktop/. Needs `npm install` in that folder first.
const DESKTOP = path.join(process.cwd(), "desktop");

test("desktop app hears the PC's sound and answers in its floating window", async ({ baseURL }) => {
  test.skip(process.platform !== "win32" || !existsSync(path.join(DESKTOP, "node_modules", "electron")), "Needs Windows and an installed desktop/ folder");
  const app = await _electron.launch({
    executablePath: createRequire(path.join(DESKTOP, "package.json"))("electron") as unknown as string,
    args: [DESKTOP, `--user-data-dir=${path.join(os.tmpdir(), `dragon-desktop-e2e-${Date.now()}`)}`],
    env: { ...(process.env as Record<string, string>), DRAGON_APP_URL: baseURL! },
  });
  try {
    const context = app.context();
    // Its own network address, so this sign-up does not use up the limit shared by the other tests.
    await context.setExtraHTTPHeaders({ "x-forwarded-for": "10.0.0.2" });
    await context.route("**/api/live/stt-token", (r) => r.fulfill({ json: { provider: "openai", token: "test-token" } }));
    await context.routeWebSocket(/api\.openai\.com/, (ws) => {
      let sent = false;
      ws.onMessage((m) => {
        if (sent || typeof m !== "string" || !m.includes("input_audio_buffer.append")) return;
        sent = true;
        ws.send(JSON.stringify({ type: "conversation.item.input_audio_transcription.completed", item_id: "i1", transcript: "What are your main strengths?" }));
      });
    });

    const page = await app.firstWindow();
    await expect(page).toHaveURL(/\/login/);
    await page.goto(`${baseURL}/signup`);
    await page.locator('input[name="name"]').waitFor();
    await signUpHere(page, baseURL!);

    await page.goto(`${baseURL}/live`);
    const panelOpened = app.waitForEvent("window");
    await page.getByRole("button", { name: /Start live session/ }).click();
    const panel = await panelOpened;
    await expect(panel.getByText("Answers appear here when a question is heard.")).toBeVisible();
    expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w: { isAlwaysOnTop(): boolean }) => w.isAlwaysOnTop()).length)).toBe(1);

    // Real Windows system-audio capture; only the transcription service is a stand-in.
    await expect(page.getByRole("radio", { name: "Meeting audio" })).toHaveAttribute("aria-checked", "true");
    await page.getByRole("button", { name: "Start listening" }).click();
    await expect(panel.getByText(/Mock answer to: What are your main strengths\?/)).toBeVisible();

    // Pausing closes the window and stops listening; resuming brings both back.
    const pause = page.getByRole("switch", { name: "Pause for Sharing" });
    await panel.getByRole("button", { name: "Pause for Sharing" }).click();
    await expect(page.getByRole("status")).toContainText("Assistant paused");
    await expect.poll(() => app.windows().length).toBe(1);
    await pause.click();
    await expect.poll(() => app.windows().length).toBe(2);
    await expect(page.getByText("Listening (OpenAI)")).toBeVisible();

    const toggle = page.getByRole("switch", { name: "Floating answers" });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await expect.poll(() => app.windows().length).toBe(1);
  } finally {
    await app.close();
  }
});

/** The Electron context has no baseURL, so make relative page.goto() calls absolute for the helper. */
async function signUpHere(page: Parameters<typeof signUp>[0], baseURL: string) {
  const goto = page.goto.bind(page);
  page.goto = (url, options) => goto(new URL(url, baseURL).href, options);
  await signUp(page, "Desktop Tester");
}
