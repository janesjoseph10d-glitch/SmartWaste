import { clientIp, handle, ok, parseJson } from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { registerCitizen } from "@/lib/services/auth-service";
import { registerSchema } from "@/lib/validation";

// POST /api/v1/auth/register — citizen self-registration (FR-01).
export const POST = handle(async (req: Request) => {
  await checkRateLimit(`register:${clientIp(req)}`, 10, 60 * 60_000);
  const input = await parseJson(req, registerSchema);
  const user = await registerCitizen(input);
  return ok({ id: user.id, name: user.name, email: user.email }, 201);
});
