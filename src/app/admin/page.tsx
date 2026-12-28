import { StatCard } from "@/components/stat-card";
import Link from "next/link";
import { ChevronRight, CircleCheck, Inbox, Truck, UserPlus } from "lucide-react";
import { FilterBar } from "@/components/admin/filter-bar";
import { BarList, TrendChart } from "@/components/charts";
import { EmptyState, fmtDate, PageHeader, PriorityBadge, RefNo, SampleTag, StatusChip } from "@/components/ui";
import { requirePageUser } from "@/lib/auth/current-user";
import { STATUS_LABELS, type ReportStatus } from "@/lib/constants";
import { getSummary } from "@/lib/services/analytics-service";
import { filtersToQuery } from "@/lib/services/filters";
import { listReports } from "@/lib/services/report-service";
import { parseFilters } from "@/lib/validation";

export const metadata = { title: "Overview" };

export default async function AdminOverview({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePageUser("ADMIN");
  const filters = parseFilters(await searchParams);
  const [s, queue] = await Promise.all([getSummary(filters), listReports(user, { ...filters, status: "SUBMITTED" }, 1, 6)]);
  const k = s.kpis;
  // Tiles link to exactly the statuses they count, keeping the active date/ward/category filters.
  const base = filtersToQuery({ ...filters, status: undefined });
  const href = (status?: string) => `/admin/reports?${[base, status ? `status=${status}` : ""].filter(Boolean).join("&")}`;
  const tiles = [
    { label: "Pending review", icon: Inbox, value: k.pendingReview, href: href("SUBMITTED,UNDER_REVIEW"), highlight: k.pendingReview > 0 },
    { label: "Awaiting assignment", icon: UserPlus, value: k.awaitingAssignment, href: href("APPROVED,REOPENED") },
    { label: "Assigned or in progress", icon: Truck, value: k.inProgress, href: href("ASSIGNED,IN_PROGRESS") },
    { label: "Completed", icon: CircleCheck, value: k.completed, href: href("COMPLETED") },
  ];

  return (
    <>
      <PageHeader title="Overview" subtitle={`${k.total} report${k.total === 1 ? "" : "s"} match these filters, ${k.rejectedOrDuplicate} rejected or marked duplicate`} />
      <FilterBar action="/admin" filters={filters} show={["from", "to", "ward", "category"]} />

      <ul className="panel-brand stagger grid grid-cols-2 gap-2 p-(--row) sm:gap-3 sm:p-(--pad) lg:grid-cols-4">
        {tiles.map((t) => (
          <li key={t.label}>
            <StatCard {...t} />
          </li>
        ))}
      </ul>

      <div className="mt-(--gap) grid grid-cols-1 gap-(--gap) xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="panel-brand reveal pad">
          <h2 className="section-title mb-4">Reports per day</h2>
          <TrendChart data={s.trend} label="Reports per day" />
        </section>
        <section className="card reveal pad">
          <h2 className="section-title mb-4">By status</h2>
          <BarList
            label="Reports by status"
            highlight={null}
            data={Object.entries(s.byStatus).filter(([, v]) => v > 0).map(([key, v]) => ({ name: STATUS_LABELS[key as ReportStatus], count: v }))}
          />
        </section>
      </div>

      <div className="mt-(--gap) grid grid-cols-1 gap-(--gap) lg:grid-cols-2">
        <section className="card reveal pad">
          <h2 className="section-title mb-4">By category</h2>
          <BarList label="Reports by category" data={s.byCategory} />
        </section>
        <section className="card reveal pad">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="section-title">Top wards</h2>
            <Link href="/admin/analytics" className="inline-flex items-center gap-0.5 text-sm text-brand hover:underline">
              Ward analytics<ChevronRight aria-hidden size={16} strokeWidth={1.75} />
            </Link>
          </div>
          <BarList label="Reports by ward" data={s.byWard.slice(0, 6)} />
        </section>
      </div>

      <section className="reveal mt-(--gap)">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="section-title">Newest reports awaiting review</h2>
          <Link href={href("SUBMITTED")} className="inline-flex items-center gap-0.5 text-sm text-brand hover:underline">
            Review queue<ChevronRight aria-hidden size={16} strokeWidth={1.75} />
          </Link>
        </div>
        {queue.items.length === 0 ? (
          <EmptyState title="Review queue is empty" />
        ) : (
          <ul className="card divide-y divide-border overflow-hidden">
            {queue.items.map((r) => (
              <li key={r.id}>
                <Link href={`/admin/reports/${r.id}`} className="grid gap-x-4 gap-y-1.5 pad-x py-3 transition-colors hover:bg-raised/60 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <RefNo value={r.referenceNo} />
                    {r.isSample && <SampleTag />}
                    <StatusChip status={r.status} />
                    <PriorityBadge priority={r.priority} />
                  </span>
                  <span className="flex flex-wrap items-center gap-x-3 text-sm text-secondary sm:justify-end">
                    <span>{r.category ?? "Not sure"}</span>
                    <span className="text-muted">{r.ward ?? "Unmapped"}</span>
                    <span className="text-xs text-muted tabular-nums">{fmtDate(r.createdAt)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
