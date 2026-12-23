import "server-only";
import { headers } from "next/headers";

// In-memory fixed-window limiter. Good enough for a single server;
// swap for Redis/Upstash when running multiple instances.
const buckets = new Map<string, { count: number; resetAt: number }>();

export async function rateLimit(scope: string, key: string, limit: number, windowMs: number) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const id = `${scope}:${ip}:${key}`;
  const now = Date.now();
  const bucket = buckets.get(id);

  if (!bucket || bucket.resetAt < now) {
    buckets.set(id, { count: 1, resetAt: now + windowMs });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}
