import "server-only";
import { prisma } from "@/lib/db";
import { REPORT_STATUSES, type ReportStatus } from "@/lib/constants";
import { addDays, indiaDay } from "@/lib/dates";
import type { Filters } from "@/lib/validation";
import { reportWhere } from "./filters";

// Dashboard metrics (FR-17, FR-19). Every number comes from a database query and
// responds to the active filters — nothing is hard-coded.

const MAX_TREND_DAYS = 400;
const byCountThenName = (a: { name: string; count: number }, b: { name: string; count: number }) => b.count - a.count || a.name.localeCompare(b.name);

export async function getSummary(filters: Filters) {
  const where = reportWhere(filters);
  const [byStatus, byCategory, byWard, categories, wards, dates] = await Promise.all([
    prisma.report.groupBy({ by: ["status"], where, _count: { _all: true } }),
    prisma.report.groupBy({ by: ["categoryId"], where, _count: { _all: true } }),
    prisma.report.groupBy({ by: ["wardId"], where, _count: { _all: true } }),
    prisma.wasteCategory.findMany({ select: { id: true, name: true } }),
    prisma.ward.findMany({ select: { id: true, wardName: true, wardCode: true } }),
    prisma.report.findMany({ where, select: { createdAt: true } }),
  ]);

  const statusCounts = Object.fromEntries(REPORT_STATUSES.map((s) => [s, 0])) as Record<ReportStatus, number>;
  for (const r of byStatus) statusCounts[r.status as ReportStatus] = r._count._all;
  const total = Object.values(statusCounts).reduce((a, b) => a + b, 0);

  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const wardName = new Map(wards.map((w) => [w.id, w.wardName]));

  // Daily trend, filling empty days so the series is continuous.
  const dayCounts = new Map<string, number>();
  for (const d of dates) {
    const key = indiaDay(d.createdAt);
    dayCounts.set(key, (dayCounts.get(key) ?? 0) + 1);
  }
  const trend: { date: string; count: number }[] = [];
  if (dayCounts.size) {
    const keys = [...dayCounts.keys()].sort();
    const end = filters.to ?? keys[keys.length - 1];
    const start = filters.from ?? keys[0];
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

/** Ward-wise summary table used for exports (FR-20). Contains no personal data. */
export async function wardSummary(filters: Filters) {
  const where = reportWhere(filters);
  const [rows, wards, categories] = await Promise.all([
    prisma.report.groupBy({ by: ["wardId", "status", "categoryId"], where, _count: { _all: true } }),
    prisma.ward.findMany({ orderBy: { wardCode: "asc" } }),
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
