import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { getSummary } from "@/lib/services/analytics-service";
import { parseFilters } from "@/lib/validation";

// GET /api/v1/analytics/summary?from&to&wardId&categoryId&status&priority (FR-17, FR-19)
export const GET = handle(async (req: Request) => {
  await requireUser("ADMIN");
  return ok(await getSummary(parseFilters(new URL(req.url).searchParams)));
});
