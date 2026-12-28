import { handle } from "@/lib/api";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth/current-user";
import { wardReportCsv, wardReportPdf } from "@/lib/services/export-service";
import { indiaDay } from "@/lib/dates";
import { parseFilters } from "@/lib/validation";

// GET /api/v1/exports/ward-report?format=csv|pdf&<filters> — admin only, aggregated, no personal data (FR-20, AC-08)
export const GET = handle(async (req: Request) => {
  const admin = await requireUser("ADMIN");
  const url = new URL(req.url);
  const filters = parseFilters(url.searchParams);
  const format = url.searchParams.get("format") === "pdf" ? "pdf" : "csv";
  const stamp = indiaDay();
  await audit(admin.id, "export.ward_report", "export", null, { format, filters });
  if (format === "pdf") {
    const bytes = await wardReportPdf(filters);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="ward-report-${stamp}.pdf"`,
        "cache-control": "no-store",
      },
    });
  }
  return new Response("﻿" + (await wardReportCsv(filters)), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="ward-report-${stamp}.csv"`,
      "cache-control": "no-store",
    },
  });
});
