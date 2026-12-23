import "server-only";
import { db } from "./db";

// A clearly labelled example so new users can see what a scorecard looks like.
export async function createSampleInterview(userId: string) {
  await db.interview.create({
    data: {
      userId,
      isSample: true,
      company: "Sample Co.",
      role: "Software Engineer",
      startedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      durationSec: 34 * 60,
      score: 82,
      summary:
        "Strong technical depth and clear structure. Answers on trade-offs and system design landed well. Tighten the behavioural stories: lead with the result and quantify impact earlier.",
      questions: {
        create: [
          {
            position: 1,
            question: "Walk me through a project you're most proud of.",
            answer:
              "I led the rebuild of our checkout service. We moved from a monolith endpoint to an event-driven flow, which cut p95 latency from 1.4s to 380ms and dropped failed payments by 22%.",
            score: 88,
            feedback: "Great use of metrics. Mention your specific role on the team a little earlier.",
          },
          {
            position: 2,
            question: "How would you design a rate limiter for a public API?",
            answer:
              "Sliding-window counters in Redis keyed by API key and route, with a token bucket for bursts. For multi-region I'd give each region a budget and reconcile asynchronously.",
            score: 90,
            feedback: "Solid design. You could add how you'd surface limits to clients (429s and Retry-After headers).",
          },
          {
            position: 3,
            question: "Tell me about a time you disagreed with your manager.",
            answer:
              "We disagreed on shipping without load tests. I proposed a 2-day scoped test on the riskiest path; it surfaced a connection-pool bug, and we shipped one day late instead of having an outage.",
            score: 74,
            feedback: "Good outcome. Open with the result, then the conflict, to keep the interviewer hooked.",
          },
          {
            position: 4,
            question: "Why do you want to join us?",
            answer:
              "Your payments platform is solving the reliability problems I enjoy most, and the team's focus on developer experience matches how I like to work.",
            score: 76,
            feedback: "Reference something specific about the company, like a product launch or blog post.",
          },
        ],
      },
    },
  });
}
