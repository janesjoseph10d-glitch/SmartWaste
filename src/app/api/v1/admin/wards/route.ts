import { handle, ok, parseJson } from "@/lib/api";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db";
import { conflict } from "@/lib/errors";
import { wardSchema } from "@/lib/validation";

export const GET = handle(async () => {
  await requireUser("ADMIN");
  return ok(await prisma.ward.findMany({ orderBy: { wardCode: "asc" }, include: { _count: { select: { reports: true } } } }));
});

export const POST = handle(async (req: Request) => {
  const admin = await requireUser("ADMIN");
  const input = await parseJson(req, wardSchema);
  if (await prisma.ward.findUnique({ where: { wardCode: input.wardCode } })) throw conflict("A ward with this code already exists.");
  const ward = await prisma.ward.create({ data: input });
  await audit(admin.id, "ward.create", "ward", ward.id, { wardCode: ward.wardCode });
  return ok(ward, 201);
});
