import { handle, ok, parseId } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { findPossibleDuplicates } from "@/lib/services/report-service";

// GET — likely duplicates by configurable distance/time rules, for human review (FR-23)
export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  await requireUser("ADMIN");
  return ok(await findPossibleDuplicates(parseId((await ctx.params).id)));
});
