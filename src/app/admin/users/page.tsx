import { PillTabs } from "@/components/pill-tabs";
import { CreateUserForm, UserRowActions } from "@/components/admin/manage-forms";
import { EmptyState, fmtDate, PageHeader, Pagination } from "@/components/ui";
import { Avatar } from "@/components/avatar";
import { avatarUrl, requirePageUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db";
import { parsePage } from "@/lib/validation";

export const metadata = { title: "Workers & users" };

const PAGE_SIZE = 25;
const TABS = [
  { v: "WORKER", label: "Workers" },
  { v: "ADMIN", label: "Admins" },
  { v: "CITIZEN", label: "Citizens" },
];

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ role?: string; page?: string | string[] }> }) {
  const me = await requirePageUser("ADMIN");
  const sp = await searchParams;
  const requested = sp.role;
  const role = TABS.some((t) => t.v === requested) ? requested! : "WORKER";
  const total = await prisma.user.count({ where: { role } });
  // Past the end: show the last page rather than an empty one.
  const page = Math.min(parsePage(sp.page), Math.max(1, Math.ceil(total / PAGE_SIZE)));
  const [users, wards, open, done] = await Promise.all([
    prisma.user.findMany({ where: { role }, orderBy: [{ isActive: "desc" }, { name: "asc" }, { id: "asc" }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, select: { id: true, name: true, email: true, phone: true, role: true, wardId: true, isActive: true, createdAt: true, avatarKey: true, ward: { select: { wardCode: true, wardName: true } } } }),
    prisma.ward.findMany({ where: { OR: [{ isActive: true }, { users: { some: { role } } }] }, orderBy: { wardCode: "asc" }, select: { id: true, wardName: true, wardCode: true, isActive: true } }),
    prisma.task.groupBy({ by: ["workerId"], where: { isCurrent: true, taskStatus: { in: ["ASSIGNED", "IN_PROGRESS"] } }, _count: { _all: true } }),
    prisma.task.groupBy({ by: ["workerId"], where: { taskStatus: "COMPLETED" }, _count: { _all: true } }),
  ]);
  const openBy = new Map(open.map((o) => [o.workerId, o._count._all]));
  const doneBy = new Map(done.map((o) => [o.workerId, o._count._all]));

  return (
    <>
      <PageHeader title="Workers & users" />
      <div className="grid gap-(--gap) xl:grid-cols-[1fr_380px]">
        <div>
          <PillTabs label="Role" className="mb-(--gap) max-w-sm" current={TABS.findIndex((t) => t.v === role)} items={TABS.map((t) => ({ href: `/admin/users?role=${t.v}`, label: t.label }))} />
          {users.length === 0 ? <EmptyState title="No accounts" /> : (
            <ul className="card divide-y divide-border">
              {users.map((u) => (
                <li key={u.id} className={`flex flex-col gap-3 pad-x py-4 ${u.isActive ? "" : "bg-raised/60"}`}>
                  <div className="flex min-w-0 gap-3">
                  <Avatar name={u.name} url={avatarUrl(u.avatarKey)} tone="bg-brand-soft text-brand" />
                  <div className="min-w-0">
                    <p className="font-display font-bold">
                      {u.name}
                      {!u.isActive && <span className="ml-2 inline-flex min-h-5 items-center rounded bg-raised px-1.5 align-middle text-xs font-medium text-secondary">Inactive</span>}
                      {u.id === me.id && <span className="ml-2 text-xs text-muted">(you)</span>}
                    </p>
                    <p className="text-sm break-words text-muted">{u.email}{u.phone ? ` · ${u.phone}` : ""}</p>
                    <p className="text-sm break-words text-muted">
                      {u.ward ? `${u.ward.wardCode} ${u.ward.wardName}` : "No ward"} · joined {fmtDate(u.createdAt, false)}
                      {role === "WORKER" && <> · <strong className="text-foreground">{openBy.get(u.id) ?? 0}</strong> open, {doneBy.get(u.id) ?? 0} completed</>}
                    </p>
                  </div>
                  </div>
                  <UserRowActions user={{ id: u.id, wardId: u.wardId, isActive: u.isActive, role: u.role }} wards={wards.filter((w) => w.isActive || w.id === u.wardId)} isSelf={u.id === me.id} />
                </li>
              ))}
            </ul>
          )}
          <Pagination page={page} pageSize={PAGE_SIZE} total={total} hrefFor={(p) => `/admin/users?role=${role}&page=${p}`} />
        </div>
        <section className="card pad h-fit">
          <h2 className="section-title mb-4">Add worker or admin</h2>
          <CreateUserForm wards={wards.filter((w) => w.isActive)} />
          <p className="hint mt-3">Citizens register themselves. Staff accounts are created here only.</p>
        </section>
      </div>
    </>
  );
}
