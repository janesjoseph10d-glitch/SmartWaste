import { handle, ok, parseId, parseJson } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { addWorkNotes } from "@/lib/services/report-service";
import { workNotesSchema } from "@/lib/validation";

// POST — append work notes to the caller's task (FR-13)
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const worker = await requireUser("WORKER");
  const id = parseId((await ctx.params).id);
  const { workNotes } = await parseJson(req, workNotesSchema);
  await addWorkNotes(worker, id, workNotes);
  return ok({ saved: true });
});
