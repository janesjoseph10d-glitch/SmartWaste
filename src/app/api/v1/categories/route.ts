import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db";

// GET — active waste categories for report forms
export const GET = handle(async () => {
  await requireUser();
  return ok(await prisma.wasteCategory.findMany({ where: { isActive: true }, orderBy: { id: "asc" }, select: { id: true, name: true, description: true } }));
});
