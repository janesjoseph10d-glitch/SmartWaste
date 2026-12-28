import { CreateCategoryForm, CreateWardForm, EntityRowActions } from "@/components/admin/manage-forms";
import { PageHeader } from "@/components/ui";
import { requirePageUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db";

export const metadata = { title: "Wards & categories" };

const reports = (n = 0) => `${n} report${n === 1 ? "" : "s"}`;

function Inactive() {
  return <span className="ml-2 inline-flex h-5 items-center rounded bg-raised px-1.5 align-middle text-[11px] font-medium text-secondary">Inactive</span>;
}

export default async function WardsPage() {
  await requirePageUser("ADMIN");
  const [wards, categories, wardCounts, catCounts] = await Promise.all([
    prisma.ward.findMany({ orderBy: { wardCode: "asc" } }),
    prisma.wasteCategory.findMany({ orderBy: { id: "asc" } }),
    prisma.report.groupBy({ by: ["wardId"], where: { deletedAt: null }, _count: { _all: true } }),
    prisma.report.groupBy({ by: ["categoryId"], where: { deletedAt: null }, _count: { _all: true } }),
  ]);
  const wc = new Map(wardCounts.map((r) => [r.wardId, r._count._all]));
  const cc = new Map(catCounts.map((r) => [r.categoryId, r._count._all]));

  return (
    <>
      <PageHeader title="Wards & categories" subtitle="Records are never deleted. Deactivate them to hide them from forms while keeping history." />
      <div className="grid gap-(--gap) xl:grid-cols-2">
        <section>
          <div className="card mb-(--gap) overflow-hidden">
            <h2 className="section-title border-b border-border pad-x py-3">Wards ({wards.length})</h2>
            <ul className="max-h-[560px] divide-y divide-border overflow-y-auto">
              {wards.map((w) => (
                <li key={w.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pad-x py-3">
                  <div>
                    <p className="text-sm"><span className="font-mono text-xs text-muted">{w.wardCode}</span> <strong>{w.wardName}</strong>{!w.isActive && <Inactive />}</p>
                    <p className="text-xs text-muted">{reports(wc.get(w.id))}{w.centerLat != null && w.centerLng != null ? ` · centre ${w.centerLat.toFixed(4)}, ${w.centerLng.toFixed(4)}` : " · no centre point"}</p>
                  </div>
                  <EntityRowActions kind="wards" id={w.id} name={w.wardName} isActive={w.isActive} />
                </li>
              ))}
            </ul>
          </div>
          <div className="card pad">
            <h3 className="section-title mb-4">Add ward</h3>
            <CreateWardForm />
          </div>
        </section>
        <section>
          <div className="card mb-(--gap) overflow-hidden">
            <h2 className="section-title border-b border-border pad-x py-3">Waste categories ({categories.length})</h2>
            <ul className="divide-y divide-border">
              {categories.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pad-x py-3">
                  <div>
                    <p className="text-sm font-semibold">{c.name}{!c.isActive && <Inactive />}</p>
                    <p className="text-xs text-muted">{c.description ?? "No description"} · {reports(cc.get(c.id))}</p>
                  </div>
                  <EntityRowActions kind="categories" id={c.id} name={c.name} isActive={c.isActive} />
                </li>
              ))}
            </ul>
          </div>
          <div className="card pad">
            <h3 className="section-title mb-4">Add category</h3>
            <CreateCategoryForm />
            <p className="hint mt-2">The AI suggests only Plastic, Organic, Construction Debris or Other. New categories are for staff and citizen use.</p>
          </div>
        </section>
      </div>
    </>
  );
}
