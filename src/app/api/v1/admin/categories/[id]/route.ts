import { handle, ok, parseId, parseJson } from "@/lib/api";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db";
import { conflict, notFound } from "@/lib/errors";
import { categorySchema } from "@/lib/validation";

// PATCH — rename / describe / (de)activate a category. Never hard-deleted.
export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireUser("ADMIN");
  const id = parseId((await ctx.params).id);
  const input = await parseJson(req, categorySchema.partial());
  if (!(await prisma.wasteCategory.findUnique({ where: { id } }))) throw notFound("Category not found.");
  if (input.name) {
    const clash = await prisma.wasteCategory.findFirst({ where: { name: input.name, id: { not: id } } });
    if (clash) throw conflict("A category with this name already exists.");
  }
  const cat = await prisma.wasteCategory.update({ where: { id }, data: input });
  await audit(admin.id, "category.update", "category", id, { fields: Object.keys(input) });
  return ok(cat);
});
