import { after } from "next/server";
import { clientIp, handle, ok, parseJson } from "@/lib/api";
import { appBaseUrl, resetDelivery, sendResetLink } from "@/lib/email";
import { AppError } from "@/lib/errors";
import { checkRateLimit } from "@/lib/rate-limit";
import { createPasswordReset } from "@/lib/services/auth-service";
import { forgotSchema } from "@/lib/validation";

// POST /api/v1/auth/forgot-password. The response is identical whether or not the email exists, and
// takes as long: the account is looked up and the email sent after answering. See lib/email.ts for delivery.
export const POST = handle(async (req: Request) => {
  await checkRateLimit(`forgot:${clientIp(req)}`, 5, 15 * 60_000);
  const { email } = await parseJson(req, forgotSchema);
  // Now that this sends real email, nobody's inbox may be flooded from many addresses.
  await checkRateLimit(`forgot-email:${email}`, 5, 60 * 60_000);
  const delivery = resetDelivery();
  if (delivery === "none") {
    console.error("[password-reset] SMTP_HOST and SMTP_FROM (or SMTP_USER) are not set, so no email can be sent.");
    throw new AppError(503, "Password reset emails are not set up on this site yet. Please contact the corporation office.", undefined, "NOT_CONFIGURED");
  }
  after(async () => {
    try {
      const token = await createPasswordReset(email);
      if (!token) return;
      const link = `${appBaseUrl()}/reset-password?token=${token}`;
      if (delivery === "email") await sendResetLink(email, link);
      else console.info(`[password-reset] Reset link (valid 30 min): ${link}`);
    } catch (e) {
      console.error("[password-reset] could not be sent:", e instanceof Error ? e.message : e);
    }
  });
  return ok({ message: "If an account exists for that email, a reset link has been sent." });
});
