import type { Prisma } from "@prisma/client";
import { dayEnd, dayStart } from "@/lib/dates";
import type { Filters } from "@/lib/validation";

/** Builds a Prisma where-clause from dashboard filters (FR-19). Dates are inclusive, India day bounds. */
export function reportWhere(f: Filters, extra: Prisma.ReportWhereInput = {}): Prisma.ReportWhereInput {
  const where: Prisma.ReportWhereInput = { deletedAt: null, ...extra };
  if (f.from || f.to) {
    where.createdAt = {
      ...(f.from ? { gte: dayStart(f.from) } : {}),
      ...(f.to ? { lte: dayEnd(f.to) } : {}),
    };
  }
  if (f.wardId) where.wardId = f.wardId;
  if (f.categoryId !== undefined) where.categoryId = f.categoryId === 0 ? null : f.categoryId;
  if (f.status) where.status = f.status.includes(",") ? { in: f.status.split(",") } : f.status;
  if (f.priority) where.priority = f.priority;
  if (f.q) where.OR = [{ referenceNo: { contains: f.q.toUpperCase() } }, { addressText: { contains: f.q, mode: "insensitive" } }];
  return where;
}

export function filtersToQuery(f: Filters): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== "") p.set(k, String(v));
  return p.toString();
}
