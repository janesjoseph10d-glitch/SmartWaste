import { AlertTriangle, CircleCheck, ClipboardList, Clock } from "lucide-react";
import Link from "next/link";
import { EmptyState, fmtDate, PriorityBadge, StatusChip } from "@/components/ui";
import { PillTabs } from "@/components/pill-tabs";
import { StatCard } from "@/components/stat-card";
import { requirePageUser } from "@/lib/auth/current-user";
import { listWorkerTasks } from "@/lib/services/report-service";

export const metadata = { title: "My tasks" };

const TABS = [
  { v: "OPEN", label: "To do" },
  { v: "COMPLETED", label: "Completed" },
  { v: "ALL", label: "All" },
];

function isOverdue(dueAt: string | null) {
  return !!dueAt && new Date(dueAt).getTime() < Date.now();
}

export default async function WorkerTasks({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requirePageUser("WORKER");
  const requested = (await searchParams).tab;
  const tab = TABS.some((t) => t.v === requested) ? requested! : "OPEN";
  const all = await listWorkerTasks(user, "ALL");
  const open = all.filter((t) => t.taskStatus === "ASSIGNED" || t.taskStatus === "IN_PROGRESS");
  const tasks = tab === "OPEN" ? open : tab === "COMPLETED" ? all.filter((t) => t.taskStatus === "COMPLETED") : all;
  const stats = [
    { label: "To do", icon: ClipboardList, value: open.length },
    { label: "Overdue", icon: Clock, value: open.filter((t) => isOverdue(t.dueAt)).length },
    { label: "Completed", icon: CircleCheck, value: all.filter((t) => t.taskStatus === "COMPLETED").length },
  ];
  return (
    <>
      <section className="panel-brand mb-(--gap) pad">
        <h1 className="page-title">My tasks</h1>
        <p className="mt-1.5 text-sm text-muted">{open.length} open task{open.length === 1 ? "" : "s"} assigned to you.</p>
        <ul className="stagger mt-4 grid grid-cols-3 gap-2 sm:gap-3">
          {stats.map((s) => <li key={s.label}><StatCard {...s} /></li>)}
        </ul>
      </section>
      <PillTabs label="Task filter" className="mb-(--gap) sm:max-w-md" current={TABS.findIndex((t) => t.v === tab)} items={TABS.map((t) => ({ href: `/worker?tab=${t.v}`, label: t.label }))} />
      {tasks.length === 0 ? (
        <EmptyState title={tab === "OPEN" ? "No open tasks" : "Nothing here yet"}>New assignments will appear here and in your notifications.</EmptyState>
      ) : (
        <ul className="stagger grid grid-cols-1 gap-2">
          {tasks.map((t) => {
            const overdue = t.taskStatus !== "COMPLETED" && isOverdue(t.dueAt);
            return (
              <li key={t.id}>
                <Link href={`/worker/tasks/${t.id}`} className="card lift flex gap-3 p-(--row)">
                  {t.report.thumbUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={t.report.thumbUrl} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover sm:h-20 sm:w-20" loading="lazy" />
                  ) : <div className="h-16 w-16 shrink-0 rounded-xl bg-raised sm:h-20 sm:w-20" />}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate font-mono text-xs font-semibold">{t.report.referenceNo}</span>
                      <StatusChip status={t.taskStatus} />
                    </div>
                    <p className="mt-1.5 flex min-w-0 items-center gap-2 text-sm">
                      <PriorityBadge priority={t.report.priority} />
                      <span className="min-w-0 truncate font-medium">{t.report.category}{t.report.ward ? <span className="font-normal text-muted"> · {t.report.ward}</span> : null}</span>
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted">{t.report.addressText ?? `${t.report.latitude.toFixed(5)}, ${t.report.longitude.toFixed(5)}`}</p>
                    {t.dueAt && (
                      <p className={`mt-1 text-xs ${overdue ? "font-semibold text-danger" : "text-muted"}`}>
                        {overdue && <AlertTriangle aria-hidden size={13} strokeWidth={2} className="mr-1 inline -mt-0.5" />}{overdue ? "Overdue · " : "Due "}{fmtDate(t.dueAt)}
                      </p>
                    )}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
