import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { listWorkerTasks } from "@/lib/services/report-service";

// GET /api/v1/worker/tasks?status=ASSIGNED|IN_PROGRESS|COMPLETED|ALL — only the caller's own current tasks (FR-12)
export const GET = handle(async (req: Request) => {
  const worker = await requireUser("WORKER");
  const status = new URL(req.url).searchParams.get("status") ?? undefined;
  return ok(await listWorkerTasks(worker, status));
});
