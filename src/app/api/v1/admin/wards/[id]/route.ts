import { handle, ok, parseId, parseJson } from "@/lib/api";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db";
import { conflict, notFound } from "@/lib/errors";
import { wardSchema } from "@/lib/validation";

// PATCH — edit or (de)activate a ward. Wards are never hard-deleted (auditability).
export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireUser("ADMIN");
  const id = parseId((await ctx.params).id);
  const input = await parseJson(req, wardSchema.partial());
  if (!(await prisma.ward.findUnique({ where: { id } }))) throw notFound("Ward not found.");
  if (input.wardCode) {
    const clash = await prisma.ward.findFirst({ where: { wardCode: input.wardCode, id: { not: id } } });
    if (clash) throw conflict("A ward with this code already exists.");
  }
  const ward = await prisma.ward.update({ where: { id }, data: input });
  await audit(admin.id, "ward.update", "ward", id, { fields: Object.keys(input) });
  return ok(ward);
});
