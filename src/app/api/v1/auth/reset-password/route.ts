import { clientIp, handle, ok, parseJson } from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { resetPassword } from "@/lib/services/auth-service";
import { resetSchema } from "@/lib/validation";

export const POST = handle(async (req: Request) => {
  await checkRateLimit(`reset:${clientIp(req)}`, 10, 15 * 60_000);
  const { token, password } = await parseJson(req, resetSchema);
  await resetPassword(token, password);
  return ok({ message: "Password updated. You can now log in." });
});
