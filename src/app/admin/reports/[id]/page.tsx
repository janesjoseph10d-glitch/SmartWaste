import Link from "next/link";
import type { ReactNode } from "react";
import { ExternalLink } from "lucide-react";
import { notFound } from "next/navigation";
import { AiPanel, AssignPanel, EditFields, ReopenPanel, ReviewPanel } from "@/components/admin/report-actions";
import { ReportLocation } from "@/components/admin/report-location";
import { Facts, ReportPhotos, Section, Timeline } from "@/components/report-detail";
import { Alert, fmtDate, PageHeader, PriorityBadge, RefNo, SampleTag, StatusChip } from "@/components/ui";
import { requirePageUser } from "@/lib/auth/current-user";
import { SEVERITY_LABELS, type SeverityBand } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { osmPlaceLink } from "@/lib/geo/osm-links";
import { findPossibleDuplicates, getReportForUser } from "@/lib/services/report-service";
import { nextStatuses } from "@/lib/services/status-rules";
import { getSettings } from "@/lib/settings";
import { toRowId } from "@/lib/validation";

export const metadata = { title: "Report" };

const AI_STATUS: Record<string, string> = {
  COMPLETED: "Suggestion ready",
  NEEDS_REVIEW: "Low confidence — needs manual review",
  FAILED: "Analysis failed",
  PENDING: "Analysing…",
  DISABLED: "AI disabled",
};

export default async function AdminReportPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser("ADMIN");
  const id = toRowId((await params).id);
  if (id === null) notFound();
  let r;
  try {
    r = await getReportForUser(user, id);
  } catch (e) {
    if (e instanceof AppError && e.status === 404) notFound();
    throw e;
  }

  const [settings, dups, workerRows, wards, categories, openCounts] = await Promise.all([
    getSettings(),
    findPossibleDuplicates(id),
    prisma.user.findMany({ where: { role: "WORKER", isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true, ward: { select: { wardName: true } } } }),
    prisma.ward.findMany({ where: { isActive: true }, orderBy: { wardCode: "asc" }, select: { id: true, wardName: true } }),
    prisma.wasteCategory.findMany({ where: { isActive: true }, orderBy: { id: "asc" }, select: { id: true, name: true } }),
    prisma.task.groupBy({ by: ["workerId"], where: { isCurrent: true, taskStatus: { in: ["ASSIGNED", "IN_PROGRESS"] } }, _count: { _all: true } }),
  ]);
  const open = new Map(openCounts.map((o) => [o.workerId, o._count._all]));
  const workers = workerRows.map((w) => ({ id: w.id, name: w.name, ward: w.ward?.wardName ?? null, open: open.get(w.id) ?? 0 }));
  // Suggest same-ward workers first.
  if (r.ward) workers.sort((a, b) => Number(b.ward === r.ward!.name) - Number(a.ward === r.ward!.name) || a.open - b.open);

  const allowed = nextStatuses(r.status, "ADMIN");
  const currentTask = r.tasks.find((t) => t.isCurrent);
  const canAssign = allowed.includes("ASSIGNED");
  const canReopen = allowed.includes("REOPENED");
  const wardOpts = wards.map((w) => ({ id: w.id, name: w.wardName }));
  if (r.ward && !wardOpts.some((w) => w.id === r.ward!.id)) wardOpts.push({ id: r.ward.id, name: `${r.ward.name} (inactive)` });
  const categoryOpts = [...categories];
  if (r.category && !categoryOpts.some((c) => c.id === r.category!.id)) categoryOpts.push({ id: r.category.id, name: `${r.category.name} (inactive)` });
  const priorities = settings.priorities.includes(r.priority) ? settings.priorities : [...settings.priorities, r.priority];
  const reviewOpts = allowed.filter((s) => ["UNDER_REVIEW", "APPROVED", "REJECTED", "DUPLICATE"].includes(s));
  const ai = r.ai;
  // An analysis cut off by a server restart stays "pending"; after a minute it can be run again.
  const stuck = ai?.resultStatus === "PENDING" && new Date().getTime() - new Date(ai.createdAt).getTime() > 60_000;

  return (
    <>
      <PageHeader
        back={{ href: "/admin/reports", label: "Reports" }}
        title={<RefNo value={r.referenceNo} large />}
        subtitle={<>Submitted {fmtDate(r.createdAt)} · last updated {fmtDate(r.updatedAt)}</>}
        actions={<>{r.isSample && <SampleTag />}<PriorityBadge priority={r.priority} /><StatusChip status={r.status} /></>}
      />
      {r.duplicateOf && (
        <div className="mb-(--gap)"><Alert kind="info">Duplicate of <Link className="font-mono font-semibold underline" href={`/admin/reports/${r.duplicateOf.id}`}>{r.duplicateOf.referenceNo}</Link>.</Alert></div>
      )}

      <div className="grid gap-(--gap) xl:grid-cols-[1.25fr_1fr]">
        <div className="space-y-(--gap)">
          <Section title="Photos"><ReportPhotos images={r.images} /></Section>
          <Section title="Location" actions={<a className="btn-secondary btn-sm" href={osmPlaceLink({ lat: r.latitude, lng: r.longitude })} target="_blank" rel="noreferrer"><ExternalLink aria-hidden size={14} strokeWidth={1.75} />Open in maps</a>}>
            <ReportLocation key={`${r.latitude},${r.longitude}`} reportId={r.id} lat={r.latitude} lng={r.longitude} />
            <p className="hint font-mono">
              {r.latitude.toFixed(6)}, {r.longitude.toFixed(6)} · {r.locationSource === "GPS" ? `GPS${r.locationAccuracy ? ` ±${Math.round(r.locationAccuracy)} m` : ""}` : "Map pin"}
            </p>
          </Section>
          <Section title="Details">
            <Facts rows={[
              ["Category", r.category?.name ?? "Not sure"],
              ["Citizen size estimate", r.severityReported ? SEVERITY_LABELS[r.severityReported as SeverityBand] : null],
              ["Ward", r.ward ? `${r.ward.code} — ${r.ward.name}` : "Unmapped"],
              ["Landmark", r.addressText],
              ["Description", r.description],
              ["Reporter", r.citizen ? <>{r.citizen.name} · {r.citizen.phone ?? r.citizen.email}</> : null],
              ["Review note", r.reviewNote],
            ]} />
          </Section>
          <Section title="Edit details">
            <EditFields
              // Rebuilt only when one of these values changes, not on every update, which would wipe unsaved edits.
              key={JSON.stringify([r.ward?.id, r.category?.id, r.priority, r.addressText])}
              reportId={r.id}
              wards={wardOpts}
              categories={categoryOpts}
              priorities={priorities}
              value={{ wardId: r.ward?.id ?? null, categoryId: r.category?.id ?? null, priority: r.priority, addressText: r.addressText }}
            />
          </Section>
        </div>

        <div className="space-y-(--gap)">
          {reviewOpts.length > 0 && (
            <Section title="Review">
              <ReviewPanel key={r.status} reportId={r.id} allowed={reviewOpts} priorities={priorities} currentPriority={r.priority} reopening={r.status === "REJECTED" || r.status === "DUPLICATE"} suggestedDuplicate={dups[0]?.referenceNo} />
            </Section>
          )}
          {canAssign && (
            <Section title={currentTask ? "Reassign" : "Assign to worker"}>
              <AssignPanel key={`${r.status}-${currentTask?.id ?? 0}`} reportId={r.id} workers={workers} priorities={priorities} currentPriority={r.priority} currentWorkerId={currentTask?.worker.id} />
            </Section>
          )}
          {canReopen && <Section title="Reopen"><ReopenPanel reportId={r.id} /></Section>}

          <Section title="Possible duplicates">
            {dups.length === 0 ? (
              <p className="text-sm text-muted">None within {settings.duplicateRadiusMeters} m and {settings.duplicateWindowDays} days.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {dups.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/reports/${d.id}`} className="font-mono font-medium text-brand hover:underline">{d.referenceNo}</Link>
                    <StatusChip status={d.status} />
                    <span className="text-muted">{d.distanceM} m away · {d.category ?? "Not sure"} · {fmtDate(d.createdAt, false)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="hint mt-2">Flagged by distance and time only. Confirm by comparing photos before marking a duplicate.</p>
          </Section>

          <Section title="AI suggestion">
            {!ai ? (
              <p className="text-sm text-muted">No analysis recorded.</p>
            ) : (
              <div className="space-y-3">
                {ai.predictedCategory && ai.confidence != null && (
                  <div className="panel-brand p-4">
                    <div className="flex items-end justify-between gap-3">
                      <p className="min-w-0"><span className="block text-xs text-muted">Suggested category</span><span className="font-display text-[17px] font-semibold">{ai.predictedCategory}</span></p>
                      <p className="shrink-0 text-right"><span className="block text-xs text-muted">Confidence</span><span className="font-display text-[22px] font-bold leading-none tabular-nums">{Math.round(ai.confidence * 100)}%</span></p>
                    </div>
                    <div aria-hidden className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20"><div className="bar-grow h-full rounded-full bg-lime" style={{ width: `${Math.round(ai.confidence * 100)}%` }} /></div>
                  </div>
                )}
                <Facts rows={[
                  ["Status", AI_STATUS[ai.resultStatus] ?? ai.resultStatus],
                  ["Suggested category", ai.predictedCategory ? `${ai.predictedCategory}${ai.confidence != null ? ` (${Math.round(ai.confidence * 100)}% confidence)` : ""}` : null],
                  ["Size", ai.quantityBand ? `${ai.quantityBand} (${ai.quantityMethod ?? "citizen estimate"})` : null],
                  ["Corrected to", ai.correctedCategory || ai.correctedQuantity ? [ai.correctedCategory, ai.correctedQuantity].filter(Boolean).join(" · ") : null],
                  ["Model", `${ai.modelName} ${ai.modelVersion}`],
                  ["Error", ai.errorMessage],
                ].filter(([, v], i) => i < 2 || v != null) as [string, ReactNode][]} />
                <p className="hint">Suggestions are advisory. Staff decide the category.{r.aiHistoryCount > 1 ? ` ${r.aiHistoryCount} analyses on record.` : ""}</p>
                <AiPanel key={`${ai.createdAt}-${ai.correctedCategory}-${ai.correctedQuantity}`} reportId={r.id} correctedCategory={ai.correctedCategory} correctedQuantity={ai.correctedQuantity} canRetry={ai.resultStatus !== "PENDING" || stuck} />
              </div>
            )}
          </Section>

          {r.tasks.length > 0 && (
            <Section title="Assignments">
              <ul className="space-y-3 text-sm">
                {r.tasks.map((t) => (
                  <li key={t.id} className={`rounded-xl border p-4 ${t.isCurrent ? "border-brand" : "border-border opacity-80"}`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <strong>{t.worker.name}</strong>
                      <StatusChip status={t.taskStatus} />
                      {t.isCurrent && <span className="text-xs font-semibold text-brand">Current</span>}
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      Assigned {fmtDate(t.assignedAt)}{t.assignedBy ? ` by ${t.assignedBy.name}` : ""}{t.dueAt ? ` · due ${fmtDate(t.dueAt, false)}` : ""}
                      {t.completedAt ? ` · completed ${fmtDate(t.completedAt)}` : ""}
                    </p>
                    {t.workNotes && <p className="mt-1 whitespace-pre-line">{t.workNotes}</p>}
                    {t.completionNote && <p className="mt-1"><span className="text-muted">Completion: </span>{t.completionNote}</p>}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <Section title="Status history"><Timeline items={r.timeline} /></Section>
        </div>
      </div>
    </>
  );
}
