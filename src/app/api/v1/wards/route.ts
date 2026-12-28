import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db";

// GET — active wards (for filters and profile)
export const GET = handle(async () => {
  await requireUser();
  return ok(await prisma.ward.findMany({ where: { isActive: true }, orderBy: { wardCode: "asc" }, select: { id: true, wardName: true, wardCode: true } }));
});
