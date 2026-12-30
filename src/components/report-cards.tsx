import Link from "next/link";
import { ChevronRight, ImageOff } from "lucide-react";
import type { listReports } from "@/lib/services/report-service";
import { Thumb } from "./photo";
import { fmtDate, StatusChip } from "./ui";

type Items = Awaited<ReturnType<typeof listReports>>["items"];

/** Reports under a heading per day, joined by a rail. Expects newest first, as listReports returns them. */
export function ReportTimeline({ items }: { items: Items }) {
  const days: { day: string; items: Items }[] = [];
  for (const r of items) {
    const day = fmtDate(r.createdAt, false);
    const last = days[days.length - 1];
    if (last?.day === day) last.items.push(r);
    else days.push({ day, items: [r] });
  }
  return (
    <ol className="relative space-y-6 pl-5 before:absolute before:bottom-2 before:left-[5px] before:top-2 before:w-0.5 before:rounded-full before:bg-border-strong">
      {days.map((d) => (
        <li key={d.day}>
          <h2 className="relative mb-3 text-sm font-semibold text-foreground">
            <span aria-hidden className="absolute -left-5 top-1 h-3 w-3 rounded-full bg-eco ring-4 ring-eco/25" />
            {d.day}
          </h2>
          <ReportCards items={d.items} />
        </li>
      ))}
    </ol>
  );
}

export function ReportCards({ items }: { items: Items }) {
  return (
    <ul className="stagger grid grid-cols-1 gap-2">
      {items.map((r) => (
        <li key={r.id}>
          <Link href={`/citizen/reports/${r.id}`} className="card lift group flex items-center gap-3 p-(--row) max-sm:items-start">
            {r.thumbUrl ? (
              <Thumb src={r.thumbUrl} />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-raised text-muted sm:h-20 sm:w-20">
                <ImageOff aria-hidden size={18} strokeWidth={1.5} />
              </div>
            )}
            <div className="min-w-0 flex-1">
              {/* Number and status share a line, except on phones, where the number would be cut off. */}
              <div className="flex items-center justify-between gap-x-2 max-sm:flex-col max-sm:items-start">
                <span className="min-w-0 truncate font-mono text-note font-medium tabular-nums text-foreground">{r.referenceNo}</span>
                <StatusChip status={r.status} />
              </div>
              <p className="card-name mt-1 truncate">{r.category ?? "Category not set"}</p>
              {r.ward && <p className="mt-0.5 truncate text-sm text-muted">{r.ward}</p>}
              <p className="mt-0.5 text-sm text-muted max-sm:line-clamp-2 sm:truncate">
                {/* Date first: when space runs out, the address is what gets shortened. */}
                <span className="tabular-nums">{fmtDate(r.createdAt)}</span>
                <span aria-hidden> · </span>
                {r.addressText ?? `${r.latitude.toFixed(5)}, ${r.longitude.toFixed(5)}`}
              </p>
            </div>
            <ChevronRight aria-hidden size={18} strokeWidth={1.75} className="hidden shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-0.5 sm:block" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
