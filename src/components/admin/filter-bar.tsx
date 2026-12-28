import Link from "next/link";
import { prisma } from "@/lib/db";
import { REPORT_STATUSES, STATUS_LABELS, type ReportStatus } from "@/lib/constants";
import type { Filters } from "@/lib/validation";
import { FilterButton, LinkSpinner } from "@/components/button";

/** GET-form filter bar shared by admin pages (FR-17/FR-19). Filters live in the URL so views are shareable. */
export async function FilterBar({ action, filters, show = ["from", "to", "ward", "category", "status"], extra }: {
  action: string;
  filters: Filters;
  show?: ("from" | "to" | "ward" | "category" | "status" | "priority" | "q")[];
  extra?: React.ReactNode;
}) {
  const [wards, categories] = await Promise.all([
    prisma.ward.findMany({ orderBy: { wardCode: "asc" }, select: { id: true, wardName: true, wardCode: true } }),
    prisma.wasteCategory.findMany({ orderBy: { id: "asc" }, select: { id: true, name: true } }),
  ]);
  const active = Object.values(filters).some((v) => v !== undefined && v !== "");
  return (
    <form key={JSON.stringify(filters)} /* fresh boxes when the filters change, e.g. Reset */ action={action} className="card pad mb-(--gap) grid grid-cols-2 items-end gap-x-3 gap-y-4 sm:flex sm:flex-wrap" role="search" aria-label="Filters">
      {show.includes("q") && (
        <div className="col-span-2 sm:col-span-1">
          <label htmlFor="f-q" className="label text-secondary">Reference no.</label>
          <input id="f-q" name="q" defaultValue={filters.q} className="input sm:w-44" placeholder="SWW-…" />
        </div>
      )}
      {show.includes("from") && (
        <div className="min-w-0">
          <label htmlFor="f-from" className="label text-secondary">From</label>
          <input id="f-from" type="date" name="from" defaultValue={filters.from} className="input sm:w-40" />
        </div>
      )}
      {show.includes("to") && (
        <div className="min-w-0">
          <label htmlFor="f-to" className="label text-secondary">To</label>
          <input id="f-to" type="date" name="to" defaultValue={filters.to} className="input sm:w-40" />
        </div>
      )}
      {show.includes("ward") && (
        <div className="min-w-0">
          <label htmlFor="f-ward" className="label text-secondary">Ward</label>
          <select id="f-ward" name="wardId" defaultValue={filters.wardId ?? ""} className="input sm:w-48">
            <option value="">All wards</option>
            {wards.map((w) => <option key={w.id} value={w.id}>{w.wardCode} — {w.wardName}</option>)}
          </select>
        </div>
      )}
      {show.includes("category") && (
        <div className="min-w-0">
          <label htmlFor="f-cat" className="label text-secondary">Category</label>
          <select id="f-cat" name="categoryId" defaultValue={filters.categoryId ?? ""} className="input sm:w-44">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            <option value="0">Not sure</option>
          </select>
        </div>
      )}
      {show.includes("status") && (
        <div className="col-span-2 min-w-0">
          <label htmlFor="f-status" className="label text-secondary">Status</label>
          <select id="f-status" name="status" defaultValue={filters.status ?? ""} className="input sm:w-40">
            <option value="">All statuses</option>
            {filters.status?.includes(",") && <option value={filters.status}>{filters.status.split(",").map((x) => STATUS_LABELS[x as ReportStatus]).join(" or ")}</option>}
            {REPORT_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
        </div>
      )}
      <div className="col-span-2 flex gap-2 sm:col-span-1">
        <FilterButton className="btn-primary flex-1 sm:flex-none">Apply</FilterButton>
        {active && <Link href={action} className="btn-secondary"><LinkSpinner />Reset</Link>}
      </div>
      {extra && <div className="col-span-2 flex flex-wrap gap-2 max-sm:*:flex-1 sm:ml-auto">{extra}</div>}
    </form>
  );
}
