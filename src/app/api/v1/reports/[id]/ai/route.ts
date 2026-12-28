import { after } from "next/server";
import { handle, ok, parseId, parseJson } from "@/lib/api";
import { analyseReport } from "@/lib/ai/analysis";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db";
import { conflict } from "@/lib/errors";
import { checkRateLimit } from "@/lib/rate-limit";
import { assertCanViewReport, correctAi } from "@/lib/services/report-service";
import { aiCorrectionSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

// POST — retry AI analysis (admin, or the reporting citizen after a failure) (AC-06)
export const POST = handle(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser("ADMIN", "CITIZEN");
  const id = parseId((await ctx.params).id);
  await assertCanViewReport(user, id);
  // Each run may cost money at the inference service.
  await checkRateLimit(`ai-report:${id}`, 5, 15 * 60_000);
  await checkRateLimit(`ai-user:${user.id}`, 30, 60 * 60_000);
  const latest = await prisma.aiPrediction.findFirst({ where: { reportId: id }, orderBy: { id: "desc" } });
  if (latest && latest.resultStatus === "PENDING" && Date.now() - latest.createdAt.getTime() < 60_000)
    throw conflict("Analysis is already running.");
  if (latest && user.role !== "ADMIN" && latest.resultStatus !== "FAILED")
    throw conflict("Analysis has already completed for this report.");
  await audit(user.id, "ai.retry", "report", id);
  after(() => analyseReport(id));
  return ok({ queued: true }, 202);
});

// PATCH — human correction of category / quantity; original prediction retained (AI-02, AI-08)
export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  const user = await requireUser("ADMIN", "CITIZEN");
  const id = parseId((await ctx.params).id);
  const input = await parseJson(req, aiCorrectionSchema);
  await correctAi(user, id, input);
  return ok({ corrected: true });
});
