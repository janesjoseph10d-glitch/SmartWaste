import { handle, ok, parseId, parseJson } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { reviewReport } from "@/lib/services/report-service";
import { reviewSchema } from "@/lib/validation";

// POST — admin review decision: UNDER_REVIEW | APPROVED | REJECTED | DUPLICATE (FR-10)
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireUser("ADMIN");
  const id = parseId((await ctx.params).id);
  const input = await parseJson(req, reviewSchema);
  const r = await reviewReport(admin, id, input);
  return ok({ id: r.id, status: r.status });
});
