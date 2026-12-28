import { handle, ok, parseId, parseJson } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { reopenReport } from "@/lib/services/report-service";
import { reopenSchema } from "@/lib/validation";

// POST — reopen a completed report when cleanup was insufficient; history is retained.
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireUser("ADMIN");
  const id = parseId((await ctx.params).id);
  const { note } = await parseJson(req, reopenSchema);
  const r = await reopenReport(admin, id, note);
  return ok({ id: r.id, status: r.status });
});
