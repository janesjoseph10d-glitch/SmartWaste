import { handle, ok, parseId, parseJson } from "@/lib/api";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db";
import { badRequest, notFound } from "@/lib/errors";
import { hashPassword } from "@/lib/services/auth-service";
import { assertRefs } from "@/lib/services/report-service";
import { userUpdateSchema } from "@/lib/validation";

// PATCH — update name/phone/ward, activate/deactivate, or set a new password (FR-21).
// Deactivation takes effect immediately because sessions re-check is_active on every request.
export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireUser("ADMIN");
  const id = parseId((await ctx.params).id);
  const input = await parseJson(req, userUpdateSchema);
  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) throw notFound("User not found.");
  await assertRefs({ wardId: input.wardId });
  if (id === admin.id && input.isActive === false) throw badRequest("You cannot deactivate your own account.");
  const passwordHash = input.password ? await hashPassword(input.password) : undefined;
  const updated = await prisma.$transaction(async (tx) => {
    if (target.role === "WORKER" && input.isActive === false) {
      // Held until this is saved, so no task can be given to the worker in between (see assignReport).
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${id} FOR UPDATE`;
      const open = await tx.task.count({ where: { workerId: id, isCurrent: true, taskStatus: { in: ["ASSIGNED", "IN_PROGRESS"] } } });
      if (open > 0) throw badRequest(`Reassign this worker's ${open} open task(s) before deactivating the account.`);
    }
    return tx.user.update({
      where: { id },
      data: {
        ...(input.name ? { name: input.name } : {}),
        // Sent but blank means "remove the number"; validation turns blank into undefined.
        ...("phone" in input ? { phone: input.phone ?? null } : {}),
        ...(input.wardId !== undefined ? { wardId: input.wardId } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(passwordHash ? { passwordHash } : {}),
      },
      select: { id: true, name: true, email: true, phone: true, role: true, wardId: true, isActive: true },
    });
  });
  await audit(admin.id, input.isActive === false ? "user.deactivate" : input.isActive === true ? "user.activate" : "user.update", "user", id, {
    fields: Object.keys(input).filter((k) => k !== "password"),
    passwordReset: !!input.password,
  });
  return ok(updated);
});
