import { tooMany } from "@/lib/errors";

// Fixed-window in-memory rate limiter. Suitable for a single-instance demo deployment;
// for multiple instances replace with a shared store (e.g. Redis).
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function checkRateLimit(key: string, limit: number, windowMs: number): void {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 10_000) {
      for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    }
    return;
  }
  b.count += 1;
  if (b.count > limit) throw tooMany();
}

export function resetRateLimit(key: string) {
  buckets.delete(key);
}
