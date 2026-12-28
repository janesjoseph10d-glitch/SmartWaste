import Link from "next/link";
import { Camera, ChevronRight, CircleSlash, List, Sparkles, Truck } from "lucide-react";
import { ReportCards } from "@/components/report-cards";
import { Sprig } from "@/components/leaf-art";
import { StatCard } from "@/components/stat-card";
import { EmptyState } from "@/components/ui";
import { requirePageUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db";
import { listReports } from "@/lib/services/report-service";
import { LinkSpinner } from "@/components/button";

export const metadata = { title: "Home" };

const OPEN = ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "ASSIGNED", "IN_PROGRESS", "REOPENED"];

export default async function CitizenDashboard() {
  const user = await requirePageUser("CITIZEN");
  const [grouped, ever, recent] = await Promise.all([
    prisma.report.groupBy({ by: ["status"], where: { citizenId: user.id, deletedAt: null, citizenClearedAt: null }, _count: true }),
    prisma.report.count({ where: { citizenId: user.id, deletedAt: null } }),
    listReports(user, {}, 1, 5),
  ]);
  const count = (statuses: string[]) => grouped.filter((g) => statuses.includes(g.status)).reduce((a, g) => a + g._count, 0);
  const total = grouped.reduce((a, g) => a + g._count, 0);
  const everReported = ever > 0;

  const tiles = [
    { label: "Being handled", icon: Truck, value: count(OPEN), href: `/citizen/reports?status=${OPEN.join(",")}` },
    { label: "Cleaned up", icon: Sparkles, value: count(["COMPLETED"]), href: "/citizen/reports?status=COMPLETED" },
    { label: "Closed without action", icon: CircleSlash, value: count(["REJECTED", "DUPLICATE"]), href: "/citizen/reports?status=REJECTED,DUPLICATE" },
  ];

  return (
    <>
      <section className="panel-brand relative overflow-hidden pad">
        <Sprig className="pointer-events-none absolute -right-8 -top-14 w-44 rotate-[205deg] opacity-20 sm:right-6 sm:opacity-45 sm:w-60 sway" />
        <div className="relative">
        <h1 className="page-title">Welcome back</h1>
        <p className="mt-1.5 max-w-[17rem] text-sm leading-5 text-muted sm:max-w-md">Spotted waste in a public place? Add a photo and a pin, and follow it until it is cleaned up.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/citizen/reports/new" className="btn-white"><LinkSpinner /><Camera aria-hidden size={18} strokeWidth={1.75} />Report waste</Link>
          <Link href="/citizen/reports" className="btn-secondary"><LinkSpinner /><List aria-hidden size={18} strokeWidth={1.75} />My reports</Link>
        </div>
      {total > 0 && (
        <ul className="stagger mt-4 grid grid-cols-3 gap-2 sm:gap-3">
          {tiles.map((t) => (
            <li key={t.label}>
              <StatCard {...t} />
            </li>
          ))}
        </ul>
      )}
        </div>
      </section>

      <div className="mb-3 mt-(--gap) flex items-center justify-between">
        <h2 className="section-title">Recent reports</h2>
        {total > 5 && (
          <Link href="/citizen/reports" className="inline-flex items-center gap-0.5 text-sm text-brand hover:underline">
            View all<ChevronRight aria-hidden size={16} strokeWidth={1.75} />
          </Link>
        )}
      </div>
      {recent.items.length === 0 ? (
        <EmptyState title={everReported ? "Nothing open right now" : "No reports yet"} action={<Link href="/citizen/reports/new" className="btn-primary"><LinkSpinner />{everReported ? "Report waste" : "Report your first waste spot"}</Link>}>
          Take a photo, confirm the location and submit. It takes under a minute.
        </EmptyState>
      ) : (
        <ReportCards items={recent.items} />
      )}
    </>
  );
}
