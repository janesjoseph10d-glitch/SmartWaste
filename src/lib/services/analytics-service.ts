import "server-only";
import { prisma } from "@/lib/db";
import { REPORT_STATUSES, type ReportStatus } from "@/lib/constants";
import { addDays } from "@/lib/dates";
import type { Filters } from "@/lib/validation";
import { reportWhere, reportWhereSql } from "./filters";

// Dashboard metrics (FR-17, FR-19). Every number comes from a database query and
// responds to the active filters — nothing is hard-coded.

const MAX_TREND_DAYS = 400;
const byCountThenName = (a: { name: string; count: number }, b: { name: string; count: number }) => b.count - a.count || a.name.localeCompare(b.name);

export async function getSummary(filters: Filters) {
  const where = reportWhere(filters);
  const [byStatus, byCategory, byWard, categories, wards, days] = await Promise.all([
    prisma.report.groupBy({ by: ["status"], where, _count: { _all: true } }),
    prisma.report.groupBy({ by: ["categoryId"], where, _count: { _all: true } }),
    prisma.report.groupBy({ by: ["wardId"], where, _count: { _all: true } }),
    prisma.wasteCategory.findMany({ select: { id: true, name: true } }),
    prisma.ward.findMany({ select: { id: true, wardName: true, wardCode: true } }),
    // One row per day in India; created_at is in UTC.
    prisma.$queryRaw<{ day: string; count: number }[]>`
      SELECT to_char(created_at AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS day, count(*)::int AS count
      FROM reports WHERE ${reportWhereSql(filters)} GROUP BY 1 ORDER BY 1`,
  ]);

  const statusCounts = Object.fromEntries(REPORT_STATUSES.map((s) => [s, 0])) as Record<ReportStatus, number>;
  for (const r of byStatus) statusCounts[r.status as ReportStatus] = r._count._all;
  const total = Object.values(statusCounts).reduce((a, b) => a + b, 0);

  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const wardName = new Map(wards.map((w) => [w.id, w.wardName]));

  // Daily trend, filling empty days so the series is continuous.
  const dayCounts = new Map(days.map((d) => [d.day, d.count]));
  const trend: { date: string; count: number }[] = [];
  if (days.length) {
    const end = filters.to ?? days[days.length - 1].day;
    const start = filters.from ?? days[0].day;
    // Very long ranges keep their most recent days, not their oldest.
    const earliest = addDays(end, 1 - MAX_TREND_DAYS);
    for (let key = start > earliest ? start : earliest; key <= end; key = addDays(key, 1)) {
      trend.push({ date: key, count: dayCounts.get(key) ?? 0 });
    }
  }

  return {
    total,
    kpis: {
      total,
      pendingReview: statusCounts.SUBMITTED + statusCounts.UNDER_REVIEW,
      awaitingAssignment: statusCounts.APPROVED + statusCounts.REOPENED,
      inProgress: statusCounts.ASSIGNED + statusCounts.IN_PROGRESS,
      completed: statusCounts.COMPLETED,
      rejectedOrDuplicate: statusCounts.REJECTED + statusCounts.DUPLICATE,
    },
    byStatus: statusCounts,
    byCategory: byCategory
      .map((r) => ({ name: r.categoryId ? catName.get(r.categoryId) ?? "Unknown" : "Not sure", count: r._count._all }))
      .sort(byCountThenName),
    byWard: byWard
      .map((r) => ({ name: r.wardId ? wardName.get(r.wardId) ?? "Unknown" : "Unmapped", count: r._count._all }))
      .sort(byCountThenName),
    trend,
  };
}

/** Ward-wise summary table used for exports (FR-20). With a ward filter it holds that ward only. Contains no personal data. */
export async function wardSummary(filters: Filters) {
  const where = reportWhere(filters);
  const [rows, wards, categories] = await Promise.all([
    prisma.report.groupBy({ by: ["wardId", "status", "categoryId"], where, _count: { _all: true } }),
    prisma.ward.findMany({ where: filters.wardId ? { id: filters.wardId } : {}, orderBy: { wardCode: "asc" } }),
    prisma.wasteCategory.findMany({ orderBy: { id: "asc" } }),
  ]);
  const catNames = [...categories.map((c) => c.name), "Not sure"];
  type Row = {
    wardCode: string;
    wardName: string;
    total: number;
    pending: number;
    active: number;
    completed: number;
    rejected: number;
    byCategory: Record<string, number>;
  };
  const table = new Map<number | null, Row>();
  const blank = (code: string, name: string): Row => ({
    wardCode: code,
    wardName: name,
    total: 0,
    pending: 0,
    active: 0,
    completed: 0,
    rejected: 0,
    byCategory: Object.fromEntries(catNames.map((n) => [n, 0])),
  });
  for (const w of wards) table.set(w.id, blank(w.wardCode, w.wardName));
  const catById = new Map(categories.map((c) => [c.id, c.name]));
  for (const r of rows) {
    if (!table.has(r.wardId)) table.set(r.wardId, blank("-", "Unmapped location"));
    const row = table.get(r.wardId)!;
    const n = r._count._all;
    row.total += n;
    if (r.status === "SUBMITTED" || r.status === "UNDER_REVIEW") row.pending += n;
    else if (["APPROVED", "ASSIGNED", "IN_PROGRESS", "REOPENED"].includes(r.status)) row.active += n;
    else if (r.status === "COMPLETED") row.completed += n;
    else row.rejected += n;
    const cat = r.categoryId ? catById.get(r.categoryId) ?? "Not sure" : "Not sure";
    row.byCategory[cat] = (row.byCategory[cat] ?? 0) + n;
  }
  return { categories: catNames, rows: [...table.values()] };
}
