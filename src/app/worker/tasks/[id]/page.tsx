import { notFound } from "next/navigation";
import { DirectionsLink } from "@/components/directions-link";
import { ReportsMap } from "@/components/map";
import { Facts, ReportPhotos, Section, Timeline } from "@/components/report-detail";
import { TaskActions } from "@/components/task-actions";
import { Alert, fmtDate, PageHeader, PriorityBadge, RefNo, StatusChip } from "@/components/ui";
import { requirePageUser } from "@/lib/auth/current-user";
import { maxUploadMb } from "@/lib/config";
import { SEVERITY_LABELS, type SeverityBand } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { getReportForUser } from "@/lib/services/report-service";
import { toRowId } from "@/lib/validation";

export const metadata = { title: "Task" };

export default async function WorkerTaskPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser("WORKER");
  const id = toRowId((await params).id);
  if (id === null) notFound();
  // Only the worker's own task (AC-03).
  const task = await prisma.task.findFirst({ where: { id, workerId: user.id } });
  if (!task) notFound();
  const r = await getReportForUser(user, task.reportId);

  return (
    <>
      <PageHeader
        back={{ href: "/worker", label: "My tasks" }}
        title={<RefNo value={r.referenceNo} large />}
        subtitle={<>Assigned {fmtDate(task.assignedAt)}{task.dueAt && <> · Due {fmtDate(task.dueAt)}</>}</>}
        actions={<><PriorityBadge priority={r.priority} /><StatusChip status={task.taskStatus} /></>}
      />
      {!task.isCurrent && (
        <div className="mb-(--gap)">
          {task.taskStatus === "COMPLETED"
            ? <Alert kind="info">You completed this task. The report was later reopened by the corporation for further cleanup.</Alert>
            : <Alert kind="warning">This task has been reassigned and is no longer yours to complete.</Alert>}
        </div>
      )}

      {/* Phones: actions first (the worker is standing at the site). Desktop: actions top-right. */}
      <div className="grid gap-(--gap) lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start">
        {task.isCurrent && (task.taskStatus === "ASSIGNED" || task.taskStatus === "IN_PROGRESS") && (
          <div className="lg:col-start-2 lg:row-start-1">
            <TaskActions taskId={task.id} taskStatus={task.taskStatus} maxUploadMb={maxUploadMb()} />
          </div>
        )}
        <div className="space-y-(--gap) lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <Section title="Location" actions={<DirectionsLink lat={r.latitude} lng={r.longitude} />}>
            <ReportsMap label="Map of the task" height="h-[540px]" openId={r.id} points={[{ id: r.id, lat: r.latitude, lng: r.longitude, ref: r.referenceNo, status: task.taskStatus, category: r.category?.name ?? null, address: r.addressText }]} />
            <p className="hint">{r.addressText ?? "No landmark given"} <span className="font-mono">({r.latitude.toFixed(6)}, {r.longitude.toFixed(6)})</span></p>
          </Section>
          <Section title="Photos"><ReportPhotos images={r.images} /></Section>
        </div>
        <div className="space-y-(--gap) lg:col-start-2">
          <Section title="Details">
            <Facts rows={[
              ["Category", r.category?.name ?? "Not sure"],
              ["Size estimate", r.severityReported ? SEVERITY_LABELS[r.severityReported as SeverityBand] : null],
              ["Ward", r.ward?.name],
              ["Description", r.description],
              ["Work notes", task.workNotes ? <span className="whitespace-pre-line">{task.workNotes}</span> : null],
              ["Completion note", task.completionNote],
            ]} />
          </Section>
          <Section title="History"><Timeline items={r.timeline} /></Section>
        </div>
      </div>
    </>
  );
}
