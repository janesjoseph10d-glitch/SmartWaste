import type { ReactNode } from "react";
import type { ShapedReport } from "@/lib/services/report-service";
import { STATUS_LABELS, type ReportStatus } from "@/lib/constants";
import { fmtDate, StatusChip } from "./ui";

const IMAGE_LABEL: Record<string, string> = { REPORT: "Reported", COMPLETION: "After cleanup" };

export function ReportPhotos({ images }: { images: ShapedReport["images"] }) {
  if (!images.length) return <p className="text-sm text-muted">No photos</p>;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {images.map((img, i) => (
        <li key={img.id} className="overflow-hidden rounded-xl border border-border bg-raised">
          <a href={img.url} target="_blank" rel="noreferrer" className="group block overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.url} alt={`${IMAGE_LABEL[img.imageType] ?? "Photo"} photo ${i + 1}`} className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-105" loading="lazy" />
          </a>
          <p className={`px-3 py-2 text-xs ${img.imageType === "COMPLETION" ? "font-medium text-brand-ink" : "text-muted"}`}>
            {IMAGE_LABEL[img.imageType] ?? img.imageType} · {fmtDate(img.createdAt)}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** Steps after which nothing more happens unless staff reopen the report. */
const CLOSED = ["COMPLETED", "REJECTED", "DUPLICATE"];

export function Timeline({ items }: { items: ShapedReport["timeline"] }) {
  return (
    <ol className="relative ml-1.5 border-l border-border-strong">
      {items.map((h, i) => (
        <li key={h.id} className="step-in relative mb-4 pl-5 last:mb-0">
          <span
            aria-hidden
            className={`step-dot absolute -left-[5.5px] top-2 h-2.5 w-2.5 rounded-full border-2 border-surface bg-brand-fill ${i === items.length - 1 && !CLOSED.includes(h.newStatus) ? "step-now" : ""}`}
          />
          <div className="flex flex-wrap items-center gap-2">
            <StatusChip status={h.newStatus} />
            <time className="text-xs text-muted" dateTime={h.changedAt}>{fmtDate(h.changedAt)}</time>
          </div>
          <p className="mt-1 text-xs text-muted">
            {h.oldStatus ? `From ${STATUS_LABELS[h.oldStatus as ReportStatus] ?? h.oldStatus} · ` : ""}by {h.actor.name}
          </p>
          {h.note && <p className="mt-2 rounded-xl bg-raised px-3 py-2.5 text-sm">{h.note}</p>}
        </li>
      ))}
    </ol>
  );
}

export function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] gap-x-3 gap-y-3 text-sm sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)] sm:gap-x-4">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted">{k}</dt>
          <dd className="min-w-0 break-words">{v ?? <span className="text-muted">Not given</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Section({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="card reveal pad">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="section-title">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function mapsLink(lat: number, lng: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}
