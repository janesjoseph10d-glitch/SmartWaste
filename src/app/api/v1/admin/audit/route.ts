import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { literal } from "@/lib/services/filters";
import { parsePage, storable } from "@/lib/validation";
import { prisma } from "@/lib/db";

// GET /api/v1/admin/audit?page=&action=&entityType= (FR-24)
export const GET = handle(async (req: Request) => {
  await requireUser("ADMIN");
  const sp = new URL(req.url).searchParams;
  const page = parsePage(sp.get("page"));
  const action = storable(sp.get("action") ?? "");
  const entityType = storable(sp.get("entityType") ?? "");
  const where = {
    ...(action ? { action: { contains: literal(action), mode: "insensitive" as const } } : {}),
    ...(entityType ? { entityType } : {}),
  };
  const [total, items] = await prisma.$transaction([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: { id: "desc" },
      skip: (page - 1) * 50,
      take: 50,
      include: { actor: { select: { name: true, role: true } } },
    }),
  ]);
  return ok({ total, page, pageSize: 50, items });
});
