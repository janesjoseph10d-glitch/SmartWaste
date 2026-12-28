import Link from "next/link";
import { ChevronRight, ImageOff } from "lucide-react";
import type { listReports } from "@/lib/services/report-service";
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
          <h2 className="relative mb-3 text-xs font-semibold text-foreground">
            <span aria-hidden className="absolute -left-5 top-0.5 h-3 w-3 rounded-full bg-eco ring-4 ring-eco/25" />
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
          <Link href={`/citizen/reports/${r.id}`} className="card lift group flex items-center gap-3 p-(--row)">
            {r.thumbUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={r.thumbUrl} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover sm:h-20 sm:w-20" loading="lazy" />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-raised text-muted sm:h-20 sm:w-20">
                <ImageOff aria-hidden size={18} strokeWidth={1.5} />
              </div>
            )}
            <div className="min-w-0 flex-1">
              {/* Reference and status share one line at every width, so cards keep the same shape. */}
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate font-mono text-xs font-medium tabular-nums text-foreground">{r.referenceNo}</span>
                <StatusChip status={r.status} />
              </div>
              <p className="mt-1.5 truncate text-sm font-medium text-foreground">
                {r.category ?? "Category not set"}
                {r.ward ? <span className="font-normal text-muted"> · {r.ward}</span> : null}
              </p>
              <p className="mt-0.5 truncate text-xs text-muted">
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
