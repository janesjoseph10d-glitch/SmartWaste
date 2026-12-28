import { Plus, Search } from "lucide-react";
import Link from "next/link";
import { EmptyState, PageHeader, Pagination } from "@/components/ui";
import { ClearCompleted } from "@/components/clear-completed";
import { prisma } from "@/lib/db";
import { requirePageUser } from "@/lib/auth/current-user";
import { REPORT_STATUSES, STATUS_LABELS, type ReportStatus } from "@/lib/constants";
import { listReports } from "@/lib/services/report-service";
import { parseFilters, parsePage } from "@/lib/validation";
import { ReportTimeline } from "@/components/report-cards";
import { FilterButton, LinkSpinner } from "@/components/button";

export const metadata = { title: "My reports" };

export default async function MyReports({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePageUser("CITIZEN");
  const sp = await searchParams;
  const filters = parseFilters(sp);
  const data = await listReports(user, { status: filters.status, q: filters.q }, parsePage(sp.page), 10);
  const page = data.page;
  const mine = { citizenId: user.id, deletedAt: null };
  const [completed, everReported] = await Promise.all([
    prisma.report.count({ where: { ...mine, status: "COMPLETED", citizenClearedAt: null } }),
    prisma.report.count({ where: mine }),
  ]);
  const qs = (p: number) => {
    const u = new URLSearchParams();
    if (filters.status) u.set("status", filters.status);
    if (filters.q) u.set("q", filters.q);
    u.set("page", String(p));
    return `/citizen/reports?${u}`;
  };

  return (
    <>
      <PageHeader title="My reports" actions={<Link href="/citizen/reports/new" className="btn-primary"><LinkSpinner /><Plus aria-hidden size={16} strokeWidth={2} />Report waste</Link>} />
      <form key={JSON.stringify(filters)} /* fresh boxes when the filters change */ className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:flex sm:flex-wrap" role="search">
        <label htmlFor="q" className="sr-only">Reference number</label>
        <div className="relative col-span-2 sm:w-64">
          <Search aria-hidden size={16} strokeWidth={1.75} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input id="q" name="q" type="search" defaultValue={filters.q} placeholder="Search reference no." className="input pl-10" />
        </div>
        <label htmlFor="status" className="sr-only">Status</label>
        <select id="status" name="status" defaultValue={filters.status ?? ""} className="input min-w-0 sm:w-48">
          <option value="">All statuses</option>
          {filters.status?.includes(",") && <option value={filters.status}>{filters.status.split(",").map((x) => STATUS_LABELS[x as ReportStatus]).join(" or ")}</option>}
          {REPORT_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
        <FilterButton className="btn-secondary">Filter</FilterButton>
        {(filters.q || filters.status) && <Link href="/citizen/reports" className="btn-ghost col-span-2 sm:col-span-1"><LinkSpinner />Clear filters</Link>}
      </form>
      {completed > 0 && <div className="mb-4 flex justify-end"><ClearCompleted count={completed} /></div>}
      {data.items.length === 0 ? (
        <EmptyState title={filters.q || filters.status ? "No reports match these filters" : everReported > 0 ? "Nothing open right now" : "No reports yet"} />
      ) : (
        <ReportTimeline items={data.items} />
      )}
      <Pagination page={page} pageSize={data.pageSize} total={data.total} hrefFor={qs} />
    </>
  );
}
