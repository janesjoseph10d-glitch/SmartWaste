import { handle, ok, parseJson } from "@/lib/api";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db";
import { assertRefs } from "@/lib/services/report-service";
import { profileSchema } from "@/lib/validation";

export const PATCH = handle(async (req: Request) => {
  const user = await requireUser();
  const input = await parseJson(req, profileSchema);
  // The ward they already have may stay, even if it has been deactivated since.
  if (input.wardId !== user.wardId) await assertRefs({ wardId: input.wardId }, { activeOnly: true });
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { name: input.name, phone: input.phone ?? null, ...(input.wardId !== undefined ? { wardId: input.wardId } : {}) },
    select: { id: true, name: true, phone: true, wardId: true },
  });
  await audit(user.id, "user.profile.update", "user", user.id);
  return ok(updated);
});
