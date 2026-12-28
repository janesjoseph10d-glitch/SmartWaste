import { handle, ok, parseJson } from "@/lib/api";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth/current-user";
import { isRole } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { badRequest, conflict } from "@/lib/errors";
import { hashPassword } from "@/lib/services/auth-service";
import { assertRefs } from "@/lib/services/report-service";
import { userCreateSchema } from "@/lib/validation";

const userSelect = { id: true, name: true, email: true, phone: true, role: true, wardId: true, isActive: true, createdAt: true } as const;

// GET /api/v1/admin/users?role=WORKER|CITIZEN|ADMIN (FR-21)
export const GET = handle(async (req: Request) => {
  await requireUser("ADMIN");
  const role = new URL(req.url).searchParams.get("role");
  if (role && !isRole(role)) throw badRequest("Invalid role.");
  return ok(await prisma.user.findMany({ where: role ? { role } : {}, orderBy: [{ role: "asc" }, { name: "asc" }, { id: "asc" }], select: userSelect }));
});

// POST — create a worker or admin account
export const POST = handle(async (req: Request) => {
  const admin = await requireUser("ADMIN");
  const input = await parseJson(req, userCreateSchema);
  await assertRefs({ wardId: input.wardId });
  if (await prisma.user.findUnique({ where: { email: input.email } })) throw conflict("An account with this email already exists.");
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      phone: input.phone ?? null,
      role: input.role,
      wardId: input.wardId ?? null,
      passwordHash: await hashPassword(input.password),
    },
    select: userSelect,
  });
  await audit(admin.id, "user.create", "user", user.id, { role: user.role });
  return ok(user, 201);
});
