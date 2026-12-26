# Dragon AI

Marketing site and web app for Dragon AI, a real-time interview co-pilot.

Built with Next.js 15 (App Router), Tailwind CSS, Framer Motion, Prisma and SQLite.

## Getting started

```bash
npm install            # also runs prisma generate
cp .env.example .env   # then fill in values
npm run db:migrate     # creates prisma/dev.db
npm run dev
```

## What's included

| Area | Routes |
| --- | --- |
| Landing page | `/` |
| Auth | `/signup`, `/login`, `/forgot-password`, `/reset-password` |
| App (signed in) | `/dashboard`, `/interviews`, `/interviews/[id]`, `/live`, `/mock`, `/buy`, `/profile` |
| API | `/api/resume` (owner-only download), `/api/webhooks/razorpay` |

- **Auth:** email and password (bcrypt), database sessions in an httpOnly cookie, rate-limited login, sign-up and reset.
- **Profile:** details, target role, job description, resume upload (PDF/DOCX, file signature checked, 5 MB), password change, account deletion.
- **Interviews:** history with search, per-question scores, feedback and an AI summary. New users get one clearly labelled sample session.
- **Credits:** new accounts start with 1 free credit. Packs are defined in `src/lib/plans.ts` and shared by the landing page and checkout.

## Pause for Sharing

Live sessions and mock interviews have a **Pause for Sharing** switch. While it is on, the floating answers window is closed, microphone and system audio capture is stopped, answers in progress are cancelled and new ones are blocked. The answers are hidden from everyone, including the user. The pause survives a reload, and the 3-hour timer keeps running.

To check it by hand in Zoom, Teams or Meet, in a test call with a second device:

1. Start a live session, open Floating answers and start listening.
2. Turn on Pause for Sharing. The window closes, the bar says "Assistant paused", and Windows stops showing the microphone as in use.
3. Share your entire screen and ask a question. No answer should appear on either device.
4. Stop sharing and turn the pause off. Earlier answers and settings are still there.

## Mock interviews

`/mock` runs a practice interview (1 credit): Dragon asks each question aloud, the student speaks or types, and each answer gets a score, feedback and a stronger version. Help can be set to Full answer, Hints or No help. Finishing creates a scorecard in Interviews.

## Desktop app (Windows)

```bash
cd desktop && npm install && npm run dist   # creates desktop/dist/DragonAI-Setup.exe
```

Set `dragonUrl` in `desktop/package.json` to the live website first. The download unlocks after a purchase.

## Payments

Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` to enable Razorpay Checkout. Payments are credited when the checkout callback's signature verifies. As a backup, add a webhook in the Razorpay dashboard pointing to `/api/webhooks/razorpay` (events `payment.captured` and `order.paid`), and set `RAZORPAY_WEBHOOK_SECRET`. Crediting is idempotent, so both paths can fire safely.

Without keys, development uses a **demo checkout** that grants credits instantly. Demo checkout is always disabled when `NODE_ENV=production`.

## Before going to production

- Switch Prisma to Postgres (`provider = "postgresql"` in `prisma/schema.prisma`, plus a hosted `DATABASE_URL`).
- Move resume storage from `./uploads` to S3/R2 (`src/lib/uploads.ts`).
- Wire an email provider for password-reset links. They are currently logged to the server console (`src/app/actions/auth.ts`).
- Replace the in-memory rate limiter with Redis/Upstash if you run more than one instance (`src/lib/rate-limit.ts`).
- Replace the placeholder prices, claims, contact email and download links.

## Testing

The end-to-end suite (Playwright) builds the app in production mode into `.next-e2e/`, starts it on port 3100 with a brand-new temporary database, and drives Google Chrome through every main flow. It never touches `prisma/dev.db` or a running `npm run dev`.

```bash
npm run test:e2e      # public pages, auth, account lifecycle, live and mock sessions, desktop app, mobile layout
npm run test:report   # open the HTML report (screenshots and traces for failures)
npm run check         # lint + type check + E2E, run this before every deploy
```

Requires Google Chrome installed (`google-chrome`); Playwright uses it instead of downloading its own browser.

