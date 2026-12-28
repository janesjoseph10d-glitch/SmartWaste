import { after } from "next/server";
import { handle, ok } from "@/lib/api";
import { analyseReport } from "@/lib/ai/analysis";
import { requireUser } from "@/lib/auth/current-user";
import { badRequest } from "@/lib/errors";
import { checkRateLimit } from "@/lib/rate-limit";
import { createReport, listReports } from "@/lib/services/report-service";
import { createReportSchema, parseFilters, parsePage, parsePageSize, storable } from "@/lib/validation";

// GET /api/v1/reports — reports the caller may see (own / assigned / all for admin), filtered & paginated.
export const GET = handle(async (req: Request) => {
  const user = await requireUser();
  const url = new URL(req.url);
  const page = parsePage(url.searchParams.get("page"));
  const pageSize = parsePageSize(url.searchParams.get("pageSize"));
  return ok(await listReports(user, parseFilters(url.searchParams), page, pageSize));
});

const num = (v: FormDataEntryValue | null) => (v == null || v === "" ? undefined : Number(v));
const str = (v: FormDataEntryValue | null) => ((typeof v === "string" && storable(v).replace(/\r\n/g, "\n").trim()) || undefined);

// POST /api/v1/reports — multipart/form-data: photos (1–3), latitude, longitude, locationSource,
// locationAccuracy?, categoryId ("" = Not sure), description?, addressText?, severity?
export const POST = handle(async (req: Request) => {
  const user = await requireUser("CITIZEN");
  await checkRateLimit(`report:${user.id}`, 20, 60 * 60_000);
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw badRequest("Submit the report as multipart form data.");
  }
  const input = createReportSchema.parse({
    latitude: num(form.get("latitude")),
    longitude: num(form.get("longitude")),
    locationSource: str(form.get("locationSource")) ?? "GPS",
    locationAccuracy: num(form.get("locationAccuracy")),
    categoryId: num(form.get("categoryId")) ?? null,
    description: str(form.get("description")),
    addressText: str(form.get("addressText")),
    severity: str(form.get("severity")),
  });
  const photos = form.getAll("photos").filter((p): p is File => p instanceof File && p.size > 0);
  const report = await createReport(user, input, photos);

  // AI analysis runs after the response is sent; failure never affects the saved report (AI-03).
  after(() => analyseReport(report.id));

  return ok({ id: report.id, referenceNo: report.referenceNo, createdAt: report.createdAt, status: report.status }, 201);
});
