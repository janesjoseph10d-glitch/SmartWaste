import { clientIp, handle, ok, parseJson } from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { createPasswordReset } from "@/lib/services/auth-service";
import { forgotSchema } from "@/lib/validation";

// POST /api/v1/auth/forgot-password. The response is identical whether or not the
// email exists. Delivery: RESET_LINK_DELIVERY=console prints the link to the server
// log (development). Plug an email provider in here for deployment.
export const POST = handle(async (req: Request) => {
  checkRateLimit(`forgot:${clientIp(req)}`, 5, 15 * 60_000);
  const { email } = await parseJson(req, forgotSchema);
  const token = await createPasswordReset(email);
  if (token && (process.env.RESET_LINK_DELIVERY ?? "console") === "console") {
    const base = process.env.APP_BASE_URL ?? "http://localhost:3000";
    console.info(`[password-reset] Reset link (valid 30 min): ${base}/reset-password?token=${token}`);
  }
  return ok({ message: "If an account exists for that email, a reset link has been sent." });
});
