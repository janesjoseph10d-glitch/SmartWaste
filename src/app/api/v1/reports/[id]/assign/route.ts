import { handle, ok, parseId, parseJson } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { assignReport } from "@/lib/services/report-service";
import { assignSchema } from "@/lib/validation";

// POST — assign or reassign to an active worker (FR-11, FR-22)
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireUser("ADMIN");
  const id = parseId((await ctx.params).id);
  const input = await parseJson(req, assignSchema);
  const task = await assignReport(admin, id, input);
  return ok({ taskId: task.id, workerId: task.workerId }, 201);
});
