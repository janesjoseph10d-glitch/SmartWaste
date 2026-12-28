import { cookies } from "next/headers";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/rate-limit";
import { handle, ok, parseJson } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { changePassword } from "@/lib/services/auth-service";
import { changePasswordSchema } from "@/lib/validation";

export const PATCH = handle(async (req: Request) => {
  const user = await requireUser();
  await checkRateLimit(`password:${user.id}`, 10, 15 * 60_000);
  const { currentPassword, newPassword } = await parseJson(req, changePasswordSchema);
  const stamp = await changePassword(user.id, currentPassword, newPassword);
  // Other devices are signed out; this one gets a fresh session.
  (await cookies()).set(SESSION_COOKIE, await signSession({ uid: user.id, role: user.role, name: user.name, stamp }), sessionCookieOptions());
  return ok({ message: "Password changed." });
});
