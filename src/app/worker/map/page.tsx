import Link from "next/link";
import { ReportsMap } from "@/components/map";
import { EmptyState, PageHeader } from "@/components/ui";
import { requirePageUser } from "@/lib/auth/current-user";
import { listWorkerTasks } from "@/lib/services/report-service";

export const metadata = { title: "Task map" };

export default async function WorkerMap() {
  const user = await requirePageUser("WORKER");
  const open = (await listWorkerTasks(user, "ALL")).filter((t) => t.taskStatus === "ASSIGNED" || t.taskStatus === "IN_PROGRESS");
  return (
    <>
      <PageHeader title="Task map" subtitle="Your open tasks. Tap one for its details and the way there." />
      {open.length === 0 ? (
        <EmptyState title="No open tasks" action={<Link href="/worker?tab=COMPLETED" className="btn-secondary">Completed tasks</Link>}>New assignments will appear here.</EmptyState>
      ) : (
        <section className="card p-3">
          <ReportsMap
            label="Map of your open tasks"
            height="h-[min(640px,68dvh)]"
            points={open.map((t) => ({ id: t.id, lat: t.report.latitude, lng: t.report.longitude, ref: t.report.referenceNo, status: t.taskStatus, category: t.report.category, address: t.report.addressText, href: `/worker/tasks/${t.id}` }))}
          />
        </section>
      )}
    </>
  );
}
