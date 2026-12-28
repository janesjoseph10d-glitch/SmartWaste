import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";
import { tooMany } from "@/lib/errors";

// Fixed-window rate limiter. The counters are in the database, so every server instance shares them,
// and its clock decides when a window ends. Keys are stored hashed: they hold emails and addresses.
const hash = (key: string) => createHash("sha256").update(key).digest("base64url");

export async function checkRateLimit(key: string, limit: number, windowMs: number): Promise<void> {
  const id = hash(key);
  const seconds = windowMs / 1000;
  const [{ count }] = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO rate_limits AS r (key, count, reset_at) VALUES (${id}, 1, now() + make_interval(secs => ${seconds}::float8))
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN r.reset_at <= now() THEN 1 ELSE r.count + 1 END,
      reset_at = CASE WHEN r.reset_at <= now() THEN EXCLUDED.reset_at ELSE r.reset_at END
    RETURNING count`;
  if (Math.random() < 0.01) await prisma.$executeRaw`DELETE FROM rate_limits WHERE reset_at < now()`.catch(() => {});
  if (count > limit) throw tooMany();
}

export async function resetRateLimit(key: string): Promise<void> {
  await prisma.$executeRaw`DELETE FROM rate_limits WHERE key = ${hash(key)}`;
}
