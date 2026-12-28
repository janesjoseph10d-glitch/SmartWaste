import Link from "next/link";
import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Info, MapPin, XCircle } from "lucide-react";
import { STATUS_LABELS, type ReportStatus } from "@/lib/constants";
import { LinkSpinner } from "@/components/button";
import { Sprig } from "@/components/leaf-art";

// Status chips always carry a text label plus a dot, never colour alone (NFR-07).
// Soft tint, darker text of the same hue (4.5:1 or better), and a dot in the exact status colour.
const NEUTRAL = "bg-neutral-soft text-neutral-ink [--dot:var(--neutral-ink)]";
const STATUS_PILL: Record<string, string> = {
  SUBMITTED: NEUTRAL,
  UNDER_REVIEW: "bg-info-soft text-info-ink [--dot:var(--info)]",
  APPROVED: "bg-leaf-soft text-leaf-ink [--dot:var(--lime)]",
  ASSIGNED: "bg-info-soft text-info-ink [--dot:var(--info)]",
  IN_PROGRESS: "bg-warning-soft text-warning-ink [--dot:var(--amber)]",
  COMPLETED: "bg-success-soft text-success-ink [--dot:var(--success)]",
  REJECTED: "bg-danger-soft text-danger-ink [--dot:var(--error)]",
  DUPLICATE: NEUTRAL,
  REOPENED: "bg-warning-soft text-warning-ink [--dot:var(--amber)]",
  REASSIGNED: NEUTRAL,
  CANCELLED: NEUTRAL,
};
const EXTRA_LABELS: Record<string, string> = { REASSIGNED: "Reassigned", CANCELLED: "Cancelled" };

export function statusLabel(status: string) {
  return STATUS_LABELS[status as ReportStatus] ?? EXTRA_LABELS[status] ?? status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, " ");
}

export function StatusChip({ status }: { status: string }) {
  return (
    <span className={`inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-medium ${STATUS_PILL[status] ?? STATUS_PILL.SUBMITTED}`}>
      <span aria-hidden className="h-2 w-2 rounded-full bg-(--dot)" />
      {statusLabel(status)}
    </span>
  );
}

const PRIORITY_LEVEL: Record<string, number> = { LOW: 1, NORMAL: 2, HIGH: 3 };
const PRIORITY_CLS: Record<string, string> = { LOW: "text-muted", NORMAL: "text-secondary", HIGH: "text-priority-high", URGENT: "text-danger" };

export function priorityLabel(p: string) {
  return p.charAt(0) + p.slice(1).toLowerCase().replace(/_/g, " ");
}

/** Priority as a three-bar meter plus its name; Urgent gets a warning mark. */
export function PriorityBadge({ priority }: { priority: string }) {
  const level = PRIORITY_LEVEL[priority] ?? 2;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium ${PRIORITY_CLS[priority] ?? "text-secondary"}`}>
      {priority === "URGENT" ? (
        <AlertTriangle aria-hidden size={13} strokeWidth={2} />
      ) : (
        <svg aria-hidden width="12" height="12" viewBox="0 0 12 12">
          {[0, 1, 2].map((i) => (
            <rect key={i} x={i * 4.5} y={8 - i * 3.5} width="3" height={4 + i * 3.5} rx="1" fill="currentColor" opacity={i < level ? 1 : 0.25} />
          ))}
        </svg>
      )}
      {priorityLabel(priority)}
      <span className="sr-only"> priority</span>
    </span>
  );
}

/** Signature: the reference number as a small mono ticket stub with a pin mark. */
export function RefNo({ value, large = false }: { value: string; large?: boolean }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap font-mono font-medium tabular-nums text-foreground ${large ? "gap-2 text-[21px] font-semibold tracking-[-0.01em] sm:text-2xl" : "gap-1 text-xs"}`}>
      <MapPin aria-hidden size={large ? 20 : 13} strokeWidth={1.75} className="shrink-0 text-brand" />
      {value}
    </span>
  );
}

export function SampleTag() {
  return (
    <span className="inline-flex h-5 items-center rounded-md bg-warning-soft px-1.5 text-[11px] font-medium text-warning-ink" title="Demonstration data, not a real report">
      Sample
    </span>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 px-4 py-8 sm:py-10 text-center">
      <span className="flex h-24 w-24 items-end justify-center overflow-hidden rounded-full bg-mint">
        <Sprig className="sway w-16 origin-bottom translate-y-1" />
      </span>
      <p className="mt-2 font-display text-[17px] font-semibold text-foreground">{title}</p>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, back }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-4 sm:mb-5">
      {back && (
        <Link href={back.href} className="mb-3 inline-flex items-center gap-1 rounded-full bg-surface py-1.5 pl-2 pr-3.5 text-sm font-semibold text-brand-ink shadow-[var(--shadow-sm)] hover:bg-brand-soft"><LinkSpinner />
          <ChevronLeft aria-hidden size={16} strokeWidth={1.75} />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="page-title">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm leading-5 text-pretty text-muted">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 max-sm:[&>.btn-primary]:w-full max-sm:has-[>.btn-primary]:w-full">{actions}</div>}
      </div>
    </div>
  );
}

export function Pagination({ page, pageSize, total, hrefFor }: { page: number; pageSize: number; total: number; hrefFor: (p: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
      <span className="text-muted tabular-nums">
        Page {page} of {pages} · {total} items
      </span>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link className="btn-secondary btn-sm" href={hrefFor(page - 1)}><LinkSpinner /><ChevronLeft aria-hidden size={16} strokeWidth={1.75} />Previous</Link>
        ) : (
          <span className="btn-secondary btn-sm opacity-50" aria-disabled><ChevronLeft aria-hidden size={16} strokeWidth={1.75} />Previous</span>
        )}
        {page < pages ? (
          <Link className="btn-secondary btn-sm" href={hrefFor(page + 1)}><LinkSpinner />Next<ChevronRight aria-hidden size={16} strokeWidth={1.75} /></Link>
        ) : (
          <span className="btn-secondary btn-sm opacity-50" aria-disabled>Next<ChevronRight aria-hidden size={16} strokeWidth={1.75} /></span>
        )}
      </div>
    </nav>
  );
}

export function Alert({ kind = "info", children }: { kind?: "info" | "error" | "success" | "warning"; children: ReactNode }) {
  const { style, Icon } = {
    info: { style: "bg-info-soft text-info-ink border-info/30", Icon: Info },
    error: { style: "bg-danger-soft text-danger-ink border-error/25", Icon: XCircle },
    success: { style: "bg-success-soft text-success-ink border-success/30", Icon: CheckCircle2 },
    warning: { style: "bg-warning-soft text-warning-ink border-amber/40", Icon: AlertTriangle },
  }[kind];
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`pop-in flex gap-2 rounded-2xl border px-4 py-3 text-sm leading-5 ${style}`}>
      <Icon aria-hidden size={18} strokeWidth={1.75} className="mt-px shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function fmtDate(iso: string | Date, withTime = true) {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
    timeZone: "Asia/Kolkata",
  });
}
