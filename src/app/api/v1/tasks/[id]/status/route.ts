import { handle, ok, parseId, parseJson } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { startTask } from "@/lib/services/report-service";
import { taskStatusSchema } from "@/lib/validation";

// PATCH — worker marks an assigned task In Progress (FR-13). Completion uses /completion-evidence.
export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const worker = await requireUser("WORKER");
  const id = parseId((await ctx.params).id);
  const { workNotes } = await parseJson(req, taskStatusSchema);
  await startTask(worker, id, workNotes);
  return ok({ id, taskStatus: "IN_PROGRESS" });
});
