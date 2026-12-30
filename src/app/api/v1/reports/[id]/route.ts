import { handle, ok, parseId, parseJson } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { forbidden } from "@/lib/errors";
import { getReportForUser, updateOwnReport, updateReportFields } from "@/lib/services/report-service";
import { reportPatchSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  return ok(await getReportForUser(user, parseId((await ctx.params).id)));
});

// PATCH — admin: ward/priority/category/address/position; citizen: description/address/category while still Submitted.
export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser();
  const id = parseId((await ctx.params).id);
  const input = await parseJson(req, reportPatchSchema);
  if (user.role === "ADMIN") await updateReportFields(user, id, input);
  else if (user.role === "CITIZEN") {
    if (input.wardId !== undefined || input.priority !== undefined || input.latitude !== undefined) throw forbidden("You cannot change these fields.");
    await updateOwnReport(user, id, input);
  } else throw forbidden();
  return ok(await getReportForUser(user, id));
});
