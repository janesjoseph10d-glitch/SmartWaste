import { Download } from "lucide-react";
import { FilterBar } from "@/components/admin/filter-bar";
import { BarList, TrendChart } from "@/components/charts";
import { PageHeader } from "@/components/ui";
import { requirePageUser } from "@/lib/auth/current-user";
import { getSummary, wardSummary } from "@/lib/services/analytics-service";
import { filtersToQuery } from "@/lib/services/filters";
import { parseFilters } from "@/lib/validation";
import { DownloadButton } from "@/components/button";

export const metadata = { title: "Ward analytics" };

export default async function WardAnalytics({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePageUser("ADMIN");
  const filters = parseFilters(await searchParams);
  const [summary, table] = await Promise.all([getSummary(filters), wardSummary(filters)]);
  const q = filtersToQuery(filters);
  const rows = table.rows.filter((r) => r.total > 0 || !filters.wardId);
  const totals = rows.reduce((a, r) => ({ total: a.total + r.total, pending: a.pending + r.pending, active: a.active + r.active, completed: a.completed + r.completed, rejected: a.rejected + r.rejected }), { total: 0, pending: 0, active: 0, completed: 0, rejected: 0 });
  const rate = (r: { completed: number; total: number; rejected: number }) => (r.total - r.rejected > 0 ? `${Math.round((r.completed / (r.total - r.rejected)) * 100)}%` : "—");

  return (
    <>
      <PageHeader title="Ward analytics" subtitle="Ward-by-ward counts for planning. Exports contain no personal data." />
      <FilterBar
        action="/admin/analytics"
        filters={filters}
        extra={<>
          <DownloadButton className="btn-secondary" href={`/api/v1/exports/ward-report?format=csv${q ? `&${q}` : ""}`}><Download aria-hidden size={16} strokeWidth={1.75} />CSV</DownloadButton>
          <DownloadButton className="btn-secondary" href={`/api/v1/exports/ward-report?format=pdf${q ? `&${q}` : ""}`}><Download aria-hidden size={16} strokeWidth={1.75} />PDF</DownloadButton>
        </>}
      />
      <div className="grid grid-cols-1 gap-(--gap) lg:grid-cols-2">
        <section className="panel-brand pad">
          <h2 className="section-title mb-4">Reports per day</h2>
          <TrendChart data={summary.trend} label="Reports per day" />
        </section>
        <section className="card pad">
          <h2 className="section-title mb-4">Reports by ward</h2>
          <BarList label="Reports by ward" data={summary.byWard.slice(0, 12)} />
        </section>
      </div>

      <section className="card mt-(--gap) overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <caption className="pad-x pt-(--pad) pb-4 text-left section-title">Ward summary</caption>
          <thead className="border-b border-border bg-raised/60 text-right text-xs text-secondary">
            <tr>
              <th scope="col" className="px-4 py-3 text-left">Ward</th>
              <th scope="col" className="px-3 py-3">Total</th>
              <th scope="col" className="px-3 py-3">Pending</th>
              <th scope="col" className="px-3 py-3">Active</th>
              <th scope="col" className="px-3 py-3">Completed</th>
              <th scope="col" className="px-3 py-3">Rejected / dup.</th>
              <th scope="col" className="px-3 py-3">Completion</th>
              {table.categories.map((c) => <th key={c} scope="col" className="px-3 py-3">{c}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-right tabular-nums">
            {rows.map((r) => (
              <tr key={`${r.wardCode}-${r.wardName}`} className={r.total === 0 ? "text-muted" : ""}>
                <th scope="row" className="px-4 py-3 text-left font-normal"><span className="font-mono text-xs text-muted">{r.wardCode}</span> {r.wardName}</th>
                <td className="px-3 py-3 font-semibold">{r.total}</td>
                <td className="px-3 py-3">{r.pending}</td>
                <td className="px-3 py-3">{r.active}</td>
                <td className="px-3 py-3">{r.completed}</td>
                <td className="px-3 py-3">{r.rejected}</td>
                <td className="px-3 py-3">{rate(r)}</td>
                {table.categories.map((c) => <td key={c} className="px-3 py-3">{r.byCategory[c] ?? 0}</td>)}
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 border-border text-right font-semibold tabular-nums">
            <tr>
              <th scope="row" className="px-4 py-3 text-left">All wards</th>
              <td className="px-3 py-3">{totals.total}</td>
              <td className="px-3 py-3">{totals.pending}</td>
              <td className="px-3 py-3">{totals.active}</td>
              <td className="px-3 py-3">{totals.completed}</td>
              <td className="px-3 py-3">{totals.rejected}</td>
              <td className="px-3 py-3">{rate(totals)}</td>
              {table.categories.map((c) => <td key={c} className="px-3 py-3">{rows.reduce((a, r) => a + (r.byCategory[c] ?? 0), 0)}</td>)}
            </tr>
          </tfoot>
        </table>
        <p className="hint pad-x pb-(--pad) pt-2">Completion = completed ÷ (total − rejected/duplicate).</p>
      </section>
    </>
  );
}
