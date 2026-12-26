import "server-only";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import type { User } from "@prisma/client";
import { readUpload } from "@/lib/uploads";

// Claude Opus 5.6 requires 30-day data retention on the API account.
export const ANSWER_MODEL = "claude-opus-5-6";

// True when the SDK can find credentials: a key or token in the environment, or an `ant auth login` profile.
export const aiConfigured = () =>
  Boolean(
    process.env.ANTHROPIC_API_KEY ||
      process.env.ANTHROPIC_AUTH_TOKEN ||
      process.env.ANTHROPIC_PROFILE ||
      existsSync(path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config"), "anthropic")),
  );

let client: Anthropic | null = null;
export function anthropic() {
  // Zero-arg constructor reads ANTHROPIC_API_KEY (or an `ant auth login` profile) from the server environment.
  client ??= new Anthropic();
  return client;
}

export function aiErrorMessage(err: unknown) {
  if (err instanceof Anthropic.AuthenticationError) return "The Anthropic API key is invalid. Check ANTHROPIC_API_KEY in .env.";
  if (err instanceof Anthropic.RateLimitError) return "Claude is rate-limited right now. Try again in a moment.";
  if (err instanceof Anthropic.APIError) return `Claude API error (${err.status ?? "network"}). Try again.`;
  return "Something went wrong while answering.";
}

// Stable instructions first so they stay in the prompt cache across every question in a session.
const INSTRUCTIONS = `You are Dragon, a real-time conversation co-pilot. The user is in a live conversation (usually a job interview, sometimes a sales or client call) and the transcript of what the other person just said is given to you.

Write what the user could say next, in the first person, as the user. They will glance at it and say it aloud, so it must sound like an experienced professional talking to a colleague, and be easy to follow for both the speaker and the listener.

How it should sound:
- Everyday spoken English: contractions, short sentences, one idea per sentence. Explain any technical term in a few plain words the first time it matters.
- Confident and specific, the way someone talks about work they know well: what the situation was, what they chose, why, and what happened.
- No buzzwords, no filler openings such as "Great question", no rhetorical flourishes, and nothing that sounds written or memorised.

Shape and length:
- Open with the direct answer in one or two sentences, so the user can start speaking immediately.
- Then explain it with reasoning and one concrete example, and finish on the result or takeaway.
- Aim for 150-220 words, about 60 to 90 seconds of speech, for questions that need explaining. Simple factual questions get two to four sentences.
- Use short paragraphs of one to three sentences with a blank line between them, so the user can find their place at a glance. No headings, bullet lists, bold or tables.

Content:
- Use real projects, numbers and technologies from the user's background (resume and profile below). Never invent employers, projects, titles, dates, metrics or experience.
- If the background does not cover something, still give a useful answer: explain how it works or how the user would approach it ("The way I'd approach this is..."), without claiming to have done it.
- For behavioural questions cover the situation, task, action and result, without labelling them.
- For technical questions explain the idea simply first, then how it works in practice and one trade-off.
- For coding questions say the approach first, then the key steps, edge cases, and time/space complexity in words. Include a short code snippet only if it genuinely helps, in a fenced block with the language named.
- If the transcript is not a question (small talk, the interviewer thinking aloud, an instruction), reply with one short line suggesting how to respond, or "(no answer needed)".`;

type Profile = Pick<User, "name" | "targetRole" | "experience" | "jobDescription" | "resumeKey" | "resumeName">;

function profileText(user: Profile, context: { company?: string | null; role?: string | null }) {
  return [
    `User's name: ${user.name}`,
    `Target role: ${context.role || user.targetRole || "not specified"}`,
    context.company ? `Company: ${context.company}` : null,
    `Experience level: ${user.experience || "not specified"}`,
    `Job description:\n${user.jobDescription?.trim() || "(none provided)"}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * The cacheable part of every request: the user's resume (PDF read natively by Claude) and profile.
 * DOCX resumes are not sent; the UI asks for a PDF to get resume-grounded answers.
 */
export async function backgroundBlocks(user: Profile, context: { company?: string | null; role?: string | null }) {
  const blocks: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (user.resumeKey?.endsWith(".pdf")) {
    const pdf = await readUpload(user.resumeKey);
    blocks.push({
      type: "document",
      source: { type: "base64", media_type: "application/pdf", data: pdf.toString("base64") },
      title: user.resumeName ?? "Resume",
    });
  }
  blocks.push({
    type: "text",
    text: `My background:\n${profileText(user, context)}`,
    // Everything up to here is identical for each question in the session, so cache it.
    cache_control: { type: "ephemeral" },
  });
  return blocks;
}

export const SYSTEM_PROMPT = INSTRUCTIONS;
