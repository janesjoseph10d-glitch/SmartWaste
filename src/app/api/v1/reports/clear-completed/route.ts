import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { clearCompletedReports } from "@/lib/services/report-service";

// POST /api/v1/reports/clear-completed — hide the caller's completed reports from their own lists
export const POST = handle(async () => {
  const user = await requireUser("CITIZEN");
  return ok({ cleared: await clearCompletedReports(user) });
});
