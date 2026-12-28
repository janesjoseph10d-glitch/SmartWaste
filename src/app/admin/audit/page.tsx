import Link from "next/link";
import { EmptyState, fmtDate, PageHeader, Pagination } from "@/components/ui";
import { requirePageUser } from "@/lib/auth/current-user";
import { parsePage, storable } from "@/lib/validation";
import { prisma } from "@/lib/db";
import { literal } from "@/lib/services/filters";
import { FilterButton, LinkSpinner } from "@/components/button";

export const metadata = { title: "Audit log" };

export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePageUser("ADMIN");
  const sp = await searchParams;
  // An address can repeat a value (?action=a&action=b); the first one counts.
  const text = (v: string | string[] | undefined, max: number) => storable((Array.isArray(v) ? v[0] : v)?.slice(0, max) ?? "") || undefined;
  const action = text(sp.action, 60);
  const entityType = text(sp.entityType, 40);
  const where = { ...(action ? { action: { contains: literal(action), mode: "insensitive" as const } } : {}), ...(entityType ? { entityType } : {}) };
  const total = await prisma.auditLog.count({ where });
  // Past the end: show the last page rather than an empty one.
  const page = Math.min(parsePage(sp.page), Math.max(1, Math.ceil(total / 50)));
  const [items, types] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { id: "desc" }, skip: (page - 1) * 50, take: 50, include: { actor: { select: { name: true, role: true } } } }),
    prisma.auditLog.groupBy({ by: ["entityType"], orderBy: { entityType: "asc" } }),
  ]);
  const qs = (p: number) => {
    const u = new URLSearchParams();
    if (action) u.set("action", action);
    if (entityType) u.set("entityType", entityType);
    u.set("page", String(p));
    return `/admin/audit?${u}`;
  };

  return (
    <>
      <PageHeader title="Audit log" subtitle="Administrative and security-relevant actions. Entries cannot be edited." />
      <form key={`${action}|${entityType}`} /* fresh boxes when the filters change */ className="card pad mb-(--gap) grid items-end gap-4 sm:flex sm:flex-wrap" role="search">
        <div>
          <label htmlFor="action" className="label">Action contains</label>
          <input id="action" name="action" defaultValue={action} className="input sm:w-48" placeholder="e.g. report.review" />
        </div>
        <div>
          <label htmlFor="entityType" className="label">Entity</label>
          <select id="entityType" name="entityType" defaultValue={entityType ?? ""} className="input sm:w-40">
            <option value="">All</option>
            {types.map((t) => <option key={t.entityType} value={t.entityType}>{t.entityType}</option>)}
          </select>
        </div>
        <FilterButton className="btn-primary">Filter</FilterButton>
        {(action || entityType) && <Link href="/admin/audit" className="btn-secondary"><LinkSpinner />Reset</Link>}
      </form>
      {items.length === 0 ? (
        <EmptyState title="No audit entries" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="border-b border-border bg-raised/60 text-left text-xs text-secondary">
              <tr>
                <th scope="col" className="px-4 py-3">When</th>
                <th scope="col" className="px-4 py-3">Who</th>
                <th scope="col" className="px-4 py-3">Action</th>
                <th scope="col" className="px-4 py-3">Entity</th>
                <th scope="col" className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="stagger divide-y divide-border">
              {items.map((a) => (
                <tr key={a.id} className="align-top">
                  <td className="whitespace-nowrap px-4 py-3 text-muted">{fmtDate(a.createdAt)}</td>
                  <td className="px-4 py-3">{a.actor ? <>{a.actor.name} <span className="text-xs text-muted">({a.actor.role.toLowerCase()})</span></> : <span className="text-muted">System</span>}</td>
                  <td className="px-4 py-3 font-mono text-xs">{a.action}</td>
                  <td className="px-4 py-3 text-xs">
                    {a.entityType}{a.entityId ? ` #${a.entityId}` : ""}
                    {a.entityType === "report" && a.entityId && <> · <Link className="text-brand underline" href={`/admin/reports/${a.entityId}`}>open</Link></>}
                  </td>
                  <td className="max-w-md px-4 py-3"><code className="block truncate text-xs text-muted" title={a.metadataJson ?? ""}>{a.metadataJson ?? ""}</code></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pageSize={50} total={total} hrefFor={qs} />
    </>
  );
}
