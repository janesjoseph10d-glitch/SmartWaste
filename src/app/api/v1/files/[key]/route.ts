import { handle } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db";
import { forbidden, notFound } from "@/lib/errors";
import { assertCanViewReport } from "@/lib/services/report-service";
import { isFileKey, readImage } from "@/lib/storage";

function imageResponse(data: Buffer, mimeType: string) {
  return new Response(new Uint8Array(data), {
    headers: {
      "content-type": mimeType,
      "cache-control": "private, max-age=3600",
      "x-content-type-options": "nosniff",
      "content-disposition": "inline",
    },
  });
}

async function readOr404(key: string) {
  const data = await readImage(key);
  if (!data) throw notFound("Image file is missing from storage.");
  return data;
}

// GET /api/v1/files/[key] — serves a private evidence image after an access check (SRS §9.2).
// Citizens see their own report photos, plus the after-cleanup photo once completed.
// Profile pictures are visible to their owner and to admins only.
export const GET = handle(async (_req: Request, ctx: { params: Promise<{ key: string }> }) => {
  const user = await requireUser();
  const { key } = await ctx.params;
  if (!isFileKey(key)) throw notFound("Image not found.");
  const img = await prisma.reportImage.findUnique({ where: { fileKey: key }, include: { report: { select: { status: true } } } });
  if (!img) {
    const owner = await prisma.user.findUnique({ where: { avatarKey: key }, select: { id: true } });
    if (!owner || (owner.id !== user.id && user.role !== "ADMIN")) throw notFound("Image not found.");
    return imageResponse(await readOr404(key), "image/jpeg");
  }
  await assertCanViewReport(user, img.reportId);
  if (user.role === "CITIZEN" && img.imageType === "COMPLETION" && img.report.status !== "COMPLETED") throw forbidden();
  return imageResponse(await readOr404(img.fileKey), img.mimeType);
});
