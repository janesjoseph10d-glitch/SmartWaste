import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { findRoute } from "@/lib/services/geo-service";
import { routeSchema } from "@/lib/validation";

// GET ?from=lat,lng&to=lat,lng&mode=car|bike|foot — one route, or null when there is none. Signed-in people only.
export const GET = handle(async (req: Request) => {
  const user = await requireUser();
  const { from, to, mode } = routeSchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  await checkRateLimit(`map:route:${user.id}`, 20, 60_000);
  return ok({ route: await findRoute(from, to, mode) }, { headers: { "cache-control": "no-store" } });
});
