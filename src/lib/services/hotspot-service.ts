import "server-only";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import type { CurrentUser } from "@/lib/auth/current-user";
import { dayEnd, dayStart } from "@/lib/dates";
import { NON_ELIGIBLE_HOTSPOT_STATUSES } from "@/lib/constants";
import { dbscan, kmeans, summariseClusters, NOISE } from "@/lib/geo/clustering";
import { getSettings } from "@/lib/settings";
import { reportWhere } from "./filters";

// Hotspot detection runs (SRS §5.3). Each run stores its algorithm, parameters, filters
// and timestamp so results are reproducible (hotspot_runs / hotspot_clusters).
// Clusters are "report concentrations", not confirmed illegal dumping sites (AI-12).

export type HotspotParams = {
  algorithm: "DBSCAN" | "KMEANS";
  epsMeters?: number;
  minSamples?: number;
  k?: number;
  from?: string;
  to?: string;
  wardId?: number;
  categoryId?: number;
  status?: string;
};

export async function runHotspots(admin: CurrentUser, p: HotspotParams) {
  const settings = await getSettings();
  const eps = p.epsMeters ?? settings.dbscanEpsMeters;
  const minSamples = p.minSamples ?? settings.dbscanMinSamples;
  const k = p.k ?? 5;
  const filters = { from: p.from, to: p.to, wardId: p.wardId, categoryId: p.categoryId, status: p.status as never };

  const where = reportWhere(filters);
  if (!p.status) where.status = { notIn: NON_ELIGIBLE_HOTSPOT_STATUSES };
  const reports = await prisma.report.findMany({
    where,
    select: {
      id: true, latitude: true, longitude: true, severityReported: true, createdAt: true,
      category: { select: { name: true } },
    },
  });
  const points = reports.map((r) => ({ id: r.id, lat: r.latitude, lng: r.longitude }));
  const labels =
    points.length === 0 ? [] : p.algorithm === "KMEANS" ? kmeans(points, k) : dbscan(points, eps, minSamples);
  const clusters = summariseClusters(points, labels);
  const byId = new Map(reports.map((r) => [r.id, r]));

  const run = await prisma.$transaction(async (tx) => {
    const run = await tx.hotspotRun.create({
      data: {
        algorithm: p.algorithm,
        parametersJson: JSON.stringify(
          p.algorithm === "KMEANS" ? { k } : { epsMeters: eps, minSamples, distance: "haversine (metres)" },
        ),
        dateFrom: p.from ? dayStart(p.from) : null,
        dateTo: p.to ? dayEnd(p.to) : null,
        filtersJson: JSON.stringify({ wardId: p.wardId ?? null, categoryId: p.categoryId ?? null, status: p.status ?? "eligible (not rejected/duplicate)" }),
        pointCount: points.length,
        noiseCount: labels.filter((l) => l === NOISE).length,
        createdBy: admin.id,
      },
    });
    const rows = clusters.map((c) => {
      const members = c.pointIds.map((id) => byId.get(id)!);
      const catCounts: Record<string, number> = {};
      const sevCounts: Record<string, number> = {};
      for (const m of members) {
        const cat = m.category?.name ?? "Not sure";
        catCounts[cat] = (catCounts[cat] ?? 0) + 1;
        const sev = m.severityReported ?? "Unknown";
        sevCounts[sev] = (sevCounts[sev] ?? 0) + 1;
      }
      const dominant = Object.entries(catCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? "Not sure";
      const [first, last] = members.reduce(([a, b], { createdAt: d }) => [d < a ? d : a, d > b ? d : b], [members[0].createdAt, members[0].createdAt]);
      return {
        runId: run.id,
        clusterLabel: c.label,
        centroidLat: c.centroid.lat,
        centroidLng: c.centroid.lng,
        radiusM: Math.round(c.radiusM),
        reportCount: members.length,
        summaryJson: JSON.stringify({
          dominantCategory: dominant,
          categories: catCounts,
          severity: sevCounts,
          firstReport: first.toISOString(),
          lastReport: last.toISOString(),
          reportIds: c.pointIds,
        }),
      };
    });
    // One insert however many clusters there are; one each would take minutes on a remote database.
    if (rows.length) await tx.hotspotCluster.createMany({ data: rows });
    await audit(admin.id, "hotspot.run", "hotspot_run", run.id, { algorithm: p.algorithm, points: points.length, clusters: clusters.length }, tx);
    return run;
  });
  return getRun(run.id);
}

export async function getRun(runId?: number) {
  const run = runId
    ? await prisma.hotspotRun.findUnique({ where: { id: runId }, include: { clusters: true, creator: { select: { name: true } } } })
    : await prisma.hotspotRun.findFirst({ orderBy: { id: "desc" }, include: { clusters: true, creator: { select: { name: true } } } });
  if (!run) return null;
  const newerReports = await prisma.report.count({
    where: { createdAt: { gt: run.createdAt }, deletedAt: null, status: { notIn: NON_ELIGIBLE_HOTSPOT_STATUSES } },
  });
  return {
    id: run.id,
    algorithm: run.algorithm,
    parameters: JSON.parse(run.parametersJson) as Record<string, unknown>,
    filters: JSON.parse(run.filtersJson) as Record<string, unknown>,
    dateFrom: run.dateFrom?.toISOString() ?? null,
    dateTo: run.dateTo?.toISOString() ?? null,
    pointCount: run.pointCount,
    noiseCount: run.noiseCount,
    createdAt: run.createdAt.toISOString(),
    createdBy: run.creator.name,
    newReportsSinceRun: newerReports,
    clusters: run.clusters
      .sort((a, b) => b.reportCount - a.reportCount || a.id - b.id)
      .map((c) => ({
        id: c.id,
        label: c.clusterLabel,
        centroidLat: c.centroidLat,
        centroidLng: c.centroidLng,
        radiusM: c.radiusM,
        reportCount: c.reportCount,
        summary: JSON.parse(c.summaryJson) as {
          dominantCategory: string;
          categories: Record<string, number>;
          severity: Record<string, number>;
          firstReport: string;
          lastReport: string;
          reportIds: number[];
        },
      })),
  };
}
export type HotspotRunView = NonNullable<Awaited<ReturnType<typeof getRun>>>;
