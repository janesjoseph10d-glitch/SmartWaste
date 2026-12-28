import { handle, ok, parseJson } from "@/lib/api";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db";
import { conflict } from "@/lib/errors";
import { categorySchema } from "@/lib/validation";

export const GET = handle(async () => {
  await requireUser("ADMIN");
  return ok(await prisma.wasteCategory.findMany({ orderBy: { id: "asc" }, include: { _count: { select: { reports: true } } } }));
});

export const POST = handle(async (req: Request) => {
  const admin = await requireUser("ADMIN");
  const input = await parseJson(req, categorySchema);
  if (await prisma.wasteCategory.findUnique({ where: { name: input.name } })) throw conflict("A category with this name already exists.");
  const cat = await prisma.wasteCategory.create({ data: input });
  await audit(admin.id, "category.create", "category", cat.id, { name: cat.name });
  return ok(cat, 201);
});
