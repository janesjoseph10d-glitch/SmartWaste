import { handle } from "@/lib/api";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth/current-user";
import { reportsCsv } from "@/lib/services/export-service";
import { indiaDay } from "@/lib/dates";
import { parseFilters } from "@/lib/validation";

// GET /api/v1/exports/reports?<filters> — report-level CSV without citizen personal data (admin only)
export const GET = handle(async (req: Request) => {
  const admin = await requireUser("ADMIN");
  const filters = parseFilters(new URL(req.url).searchParams);
  await audit(admin.id, "export.reports", "export", null, { format: "csv", filters });
  return new Response("﻿" + (await reportsCsv(filters)), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="reports-${indiaDay()}.csv"`,
      "cache-control": "no-store",
    },
  });
});
