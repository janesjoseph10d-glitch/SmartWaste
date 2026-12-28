import { handle, ok, parseId, parseJson } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { getRun, runHotspots } from "@/lib/services/hotspot-service";
import { hotspotRunSchema } from "@/lib/validation";

// GET /api/v1/analytics/hotspots?runId= — latest (or given) clustering run with clusters (FR-18, AI-11)
export const GET = handle(async (req: Request) => {
  await requireUser("ADMIN");
  const raw = new URL(req.url).searchParams.get("runId");
  const runId = raw ? parseId(raw) : undefined;
  return ok(await getRun(runId));
});

// POST — run DBSCAN (default) or K-Means with parameters and filters; the run is stored (AI-09, AI-10, AI-13)
export const POST = handle(async (req: Request) => {
  const admin = await requireUser("ADMIN");
  const input = await parseJson(req, hotspotRunSchema);
  return ok(await runHotspots(admin, input), 201);
});
