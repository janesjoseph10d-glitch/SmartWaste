import { cookies } from "next/headers";
import { clientIp, handle, ok, parseJson } from "@/lib/api";
import { avatarUrl, homeFor } from "@/lib/auth/current-user";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth/session";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limit";
import { authenticate } from "@/lib/services/auth-service";
import { unreadCount } from "@/lib/services/notification-service";
import { loginSchema } from "@/lib/validation";

// POST /api/v1/auth/login (FR-02). Rate-limited per IP and per email (SRS §9.1).
export const POST = handle(async (req: Request) => {
  // Before reading the body, so that a flood of junk requests counts too.
  await checkRateLimit(`login-ip:${clientIp(req)}`, 30, 15 * 60_000);
  const input = await parseJson(req, loginSchema);
  const emailKey = `login-email:${input.email}`;
  await checkRateLimit(emailKey, 8, 15 * 60_000);
  const user = await authenticate(input.email, input.password);
  await resetRateLimit(emailKey);
  const token = await signSession({ uid: user.id, role: user.role, name: user.name, stamp: user.stamp });
  (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions());
  // For the greeting only, so it never stands in the way of signing in.
  const unread = await unreadCount(user.id).catch(() => 0);
  return ok({ id: user.id, name: user.name, role: user.role, avatarUrl: avatarUrl(user.avatarKey), unread, redirectTo: homeFor(user.role) });
});
