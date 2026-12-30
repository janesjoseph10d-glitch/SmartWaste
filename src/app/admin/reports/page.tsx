import { Download } from "lucide-react";
import Link from "next/link";
import { FilterBar } from "@/components/admin/filter-bar";
import { EmptyState, fmtDate, PageHeader, Pagination, PriorityBadge, RefNo, SampleTag, StatusChip } from "@/components/ui";
import { requirePageUser } from "@/lib/auth/current-user";
import { filtersToQuery } from "@/lib/services/filters";
import { listReports } from "@/lib/services/report-service";
import { parseFilters, parsePage } from "@/lib/validation";
import { DownloadButton } from "@/components/button";

export const metadata = { title: "Reports" };

const AI_LABEL: Record<string, string> = { COMPLETED: "", NEEDS_REVIEW: "Needs review", FAILED: "AI failed", PENDING: "Analysing…", DISABLED: "AI off" };

export default async function AdminReports({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requirePageUser("ADMIN");
  const sp = await searchParams;
  const filters = parseFilters(sp);
  const data = await listReports(user, filters, parsePage(sp.page), 25);
  const page = data.page;
  const q = filtersToQuery(filters);
  const hrefFor = (p: number) => `/admin/reports?${q ? `${q}&` : ""}page=${p}`;

  return (
    <>
      <PageHeader title="Reports" subtitle={`${data.total} report${data.total === 1 ? "" : "s"} match.`} />
      <FilterBar
        action="/admin/reports"
        filters={filters}
        show={["q", "from", "to", "ward", "category", "status"]}
        extra={<DownloadButton className="btn-mint" href={`/api/v1/exports/reports${q ? `?${q}` : ""}`}><Download aria-hidden size={16} strokeWidth={1.75} />Export CSV</DownloadButton>}
      />
      {data.items.length === 0 ? (
        <EmptyState title="No reports match these filters" />
      ) : (
        <>
        <ul className="card divide-y divide-border overflow-hidden md:hidden">
          {data.items.map((r) => (
            <li key={r.id}>
              <Link href={`/admin/reports/${r.id}`} className="block space-y-2 pad-x py-3 transition-colors hover:bg-raised/60">
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <RefNo value={r.referenceNo} />
                  <StatusChip status={r.status} />
                </span>
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-secondary">
                  <PriorityBadge priority={r.priority} />
                  <span className="font-medium text-foreground">{r.category ?? "Not sure"}</span>
                  <span className="text-muted">{r.ward ?? "Unmapped"}</span>
                  {r.isSample && <SampleTag />}
                </span>
                <span className="block text-[13px] text-muted tabular-nums">{fmtDate(r.createdAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="card hidden overflow-x-auto md:block">
          <table className="w-full min-w-[960px] text-sm">
            <thead className="border-b border-border bg-raised/60 text-left text-xs text-secondary">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Reference</th>
                <th scope="col" className="px-4 py-3 font-medium">Status</th>
                <th scope="col" className="px-4 py-3 font-medium">Priority</th>
                <th scope="col" className="px-4 py-3 font-medium">Category</th>
                <th scope="col" className="px-4 py-3 font-medium">AI suggestion</th>
                <th scope="col" className="px-4 py-3 font-medium">Ward</th>
                <th scope="col" className="px-4 py-3 font-medium">Submitted</th>
              </tr>
            </thead>
            <tbody className="stagger divide-y divide-border">
              {data.items.map((r) => (
                <tr key={r.id} className="transition-colors hover:bg-raised/50">
                  <td className="px-4 py-3">
                    <Link href={`/admin/reports/${r.id}`} className="rounded hover:underline"><RefNo value={r.referenceNo} /></Link>
                    {r.isSample && <span className="ml-2 inline-block"><SampleTag /></span>}
                  </td>
                  <td className="px-4 py-3"><StatusChip status={r.status} /></td>
                  <td className="px-4 py-3"><PriorityBadge priority={r.priority} /></td>
                  <td className="px-4 py-3">{r.category ?? <span className="text-muted">Not sure</span>}</td>
                  <td className="px-4 py-3 text-xs">
                    {r.ai ? (
                      r.ai.resultStatus === "COMPLETED" || r.ai.resultStatus === "NEEDS_REVIEW" ? (
                        <>
                          {r.ai.predictedCategory} <span className="text-muted">({Math.round((r.ai.confidence ?? 0) * 100)}%)</span>
                          {r.ai.resultStatus === "NEEDS_REVIEW" && <span className="ml-1 font-medium text-warning">· Needs review</span>}
                        </>
                      ) : <span className="text-muted">{AI_LABEL[r.ai.resultStatus] ?? r.ai.resultStatus}</span>
                    ) : <span className="text-muted">—</span>}
                  </td>
                  <td className="px-4 py-3">{r.ward ?? <span className="text-muted">Unmapped</span>}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{fmtDate(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
      <Pagination page={page} pageSize={data.pageSize} total={data.total} hrefFor={hrefFor} />
    </>
  );
}
