import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { checkRateLimit } from "@/lib/rate-limit";
import { searchPlaces } from "@/lib/services/geo-service";
import { placeSearchSchema } from "@/lib/validation";

// GET ?q=&lat=&lng= — places and addresses matching the text, those near the point first. Signed-in people only.
export const GET = handle(async (req: Request) => {
  const user = await requireUser();
  const { q, lat, lng } = placeSearchSchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  await checkRateLimit(`map:search:${user.id}`, 60, 60_000);
  return ok({ places: await searchPlaces(q, { lat, lng }) });
});
