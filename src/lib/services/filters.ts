import { Prisma } from "@prisma/client";
import { dayEnd, dayStart } from "@/lib/dates";
import type { Filters } from "@/lib/validation";

/** Text for a "contains" search: % and _ are ordinary characters here, not SQL wildcards. */
export const literal = (s: string) => s.replace(/[\\%_]/g, "\\$&");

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
  if (f.q) where.OR = [{ referenceNo: { contains: literal(f.q.toUpperCase()) } }, { addressText: { contains: literal(f.q), mode: "insensitive" } }];
  return where;
}

/** The same rules as reportWhere, as an SQL condition on `reports`, for counts Prisma cannot group. Keep the two in step. */
export function reportWhereSql(f: Filters): Prisma.Sql {
  // Times are stored in UTC without a zone, so the bounds are given the same way.
  const utc = (d: Date) => Prisma.sql`(${d.toISOString()}::timestamptz AT TIME ZONE 'UTC')`;
  const all = [Prisma.sql`deleted_at IS NULL`];
  if (f.from) all.push(Prisma.sql`created_at >= ${utc(dayStart(f.from))}`);
  if (f.to) all.push(Prisma.sql`created_at <= ${utc(dayEnd(f.to))}`);
  if (f.wardId) all.push(Prisma.sql`ward_id = ${f.wardId}`);
  if (f.categoryId !== undefined) all.push(f.categoryId === 0 ? Prisma.sql`category_id IS NULL` : Prisma.sql`category_id = ${f.categoryId}`);
  if (f.status) all.push(Prisma.sql`status IN (${Prisma.join(f.status.split(","))})`);
  if (f.priority) all.push(Prisma.sql`priority = ${f.priority}`);
  if (f.q) all.push(Prisma.sql`(reference_no LIKE ${`%${literal(f.q.toUpperCase())}%`} OR address_text ILIKE ${`%${literal(f.q)}%`})`);
  return Prisma.join(all, " AND ");
}

export function filtersToQuery(f: Filters): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== "") p.set(k, String(v));
  return p.toString();
}
