import Link from "next/link";
import { FilterBar } from "@/components/admin/filter-bar";
import { HotspotForm } from "@/components/admin/hotspot-form";
import { ReportsMap, type MapCluster, type MapPoint } from "@/components/map";
import { Alert, fmtDate, PageHeader } from "@/components/ui";
import { requirePageUser } from "@/lib/auth/current-user";
import { NON_ELIGIBLE_HOTSPOT_STATUSES } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { reportWhere } from "@/lib/services/filters";
import { getRun } from "@/lib/services/hotspot-service";
import { getSettings } from "@/lib/settings";
import { parseFilters, toRowId } from "@/lib/validation";

export const metadata = { title: "Map & hotspots" };

export default async function AdminMap({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePageUser("ADMIN");
  const sp = await searchParams;
  const filters = parseFilters(sp);
  const runId = toRowId(sp.runId) ?? undefined;
  const where = reportWhere(filters);
  if (!filters.status) where.status = { notIn: NON_ELIGIBLE_HOTSPOT_STATUSES };
  const [reports, run, settings] = await Promise.all([
    prisma.report.findMany({ where, take: 3000, orderBy: { id: "desc" }, select: { id: true, latitude: true, longitude: true, referenceNo: true, status: true, addressText: true, category: { select: { name: true } } } }),
    getRun(runId),
    getSettings(),
  ]);
  const clustered = new Set(run?.clusters.flatMap((c) => c.summary.reportIds) ?? []);
  const points: MapPoint[] = reports.map((r) => ({
    id: r.id, lat: r.latitude, lng: r.longitude, ref: r.referenceNo, status: r.status, category: r.category?.name ?? null, address: r.addressText,
    href: `/admin/reports/${r.id}`, clustered: run ? clustered.has(r.id) : undefined,
  }));
  const clusters: MapCluster[] = (run?.clusters ?? []).map((c, i) => ({
    id: c.id, lat: c.centroidLat, lng: c.centroidLng, radiusM: c.radiusM, count: c.reportCount, dominant: c.summary.dominantCategory, label: `Cluster ${i + 1}`,
  }));
  const params = run
    ? run.algorithm === "KMEANS"
      ? `k = ${run.parameters.k}`
      : `radius ${run.parameters.epsMeters} m, at least ${run.parameters.minSamples} reports`
    : "";

  return (
    <>
      <PageHeader title="Map & hotspots" subtitle="Clusters show where reports are concentrated. They are not confirmed illegal dumping sites." />
      <FilterBar action="/admin/map" filters={filters} />
      <div className="grid gap-(--gap) xl:grid-cols-[1fr_340px]">
        <section className="card p-3">
          <ReportsMap points={points} clusters={clusters} height="h-[min(640px,76dvh)]" />
          <p className="hint px-2 pb-1">
            {points.length} report{points.length === 1 ? "" : "s"} shown{reports.length >= 3000 ? " (newest 3000)" : ""}.
            {run && " Green dots are in a cluster, grey dots are not. Dashed circles mark clusters."}
          </p>
        </section>
        <div className="space-y-(--gap)">
          <section className="card pad">
            <h2 className="section-title mb-4">Run hotspot detection</h2>
            <HotspotForm defaults={{ eps: settings.dbscanEpsMeters, minSamples: settings.dbscanMinSamples }} filters={filters} />
          </section>
          {run ? (
            <section className="card pad">
              <h2 className="section-title">Run #{run.id}</h2>
              <p className="hint">{run.algorithm} · {params} · {fmtDate(run.createdAt)} by {run.createdBy}</p>
              <p className="mt-2 text-sm">{run.pointCount} reports analysed · {run.clusters.length} clusters · {run.noiseCount} not in any cluster</p>
              {run.newReportsSinceRun > 0 && <div className="mt-3"><Alert kind="warning">{run.newReportsSinceRun} new report(s) since this run. Run it again to include them.</Alert></div>}
              <ol className="mt-4 space-y-3">
                {run.clusters.map((c, i) => (
                  <li key={c.id} className="rounded-xl border border-border p-4 text-sm">
                    <p className="font-semibold">Cluster {i + 1} · {c.reportCount} reports</p>
                    <p className="text-[13px] text-muted">Mostly {c.summary.dominantCategory} · radius ≈ {c.radiusM} m</p>
                    <p className="text-[13px] text-muted">{fmtDate(c.summary.firstReport, false)} – {fmtDate(c.summary.lastReport, false)}</p>
                    <p className="mt-1 font-mono text-xs">{c.centroidLat.toFixed(5)}, {c.centroidLng.toFixed(5)}</p>
                  </li>
                ))}
              </ol>
              {runId && <Link href="/admin/map" className="mt-3 inline-block text-sm text-brand hover:underline">Show latest run</Link>}
            </section>
          ) : (
            <p className="text-sm text-muted">No clustering run yet.</p>
          )}
        </div>
      </div>
    </>
  );
}
