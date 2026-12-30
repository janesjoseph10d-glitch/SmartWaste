import Link from "next/link";
import type { ReactNode } from "react";
import { AlertTriangle, Ban, CheckCircle2, ChevronLeft, ChevronRight, CircleCheckBig, Copy, Eye, Inbox, Info, Leaf, MapPin, RotateCcw, Stamp, Truck, UserCheck, Users, XCircle, type LucideIcon } from "lucide-react";
import { STATUS_LABELS, type ReportStatus } from "@/lib/constants";
import { LinkSpinner } from "@/components/button";

// A status is a small picture of what is happening to the report, plus its name; never colour alone (NFR-07).
// The picture has the status colour, bright enough for the dark glass (3:1 or better), and the words a paler shade of it
// (4.5:1 or better). No box: it sits on the card like other text.
const STATUS_MARK: Record<string, { icon: LucideIcon; cls: string }> = {
  SUBMITTED: { icon: Inbox, cls: "text-neutral-ink" },
  UNDER_REVIEW: { icon: Eye, cls: "text-info-ink [--mark:#2dd4bf]" },
  APPROVED: { icon: Stamp, cls: "text-leaf-ink [--mark:#a3e635]" },
  ASSIGNED: { icon: UserCheck, cls: "text-info-ink [--mark:#2dd4bf]" },
  IN_PROGRESS: { icon: Truck, cls: "text-warning-ink [--mark:#fbb034]" },
  COMPLETED: { icon: CircleCheckBig, cls: "text-success-ink [--mark:#4ade80]" },
  REJECTED: { icon: Ban, cls: "text-danger-ink [--mark:#ff8a80]" },
  DUPLICATE: { icon: Copy, cls: "text-neutral-ink" },
  REOPENED: { icon: RotateCcw, cls: "text-warning-ink [--mark:#fbb034]" },
  REASSIGNED: { icon: Users, cls: "text-neutral-ink" },
  CANCELLED: { icon: Ban, cls: "text-neutral-ink" },
};
const EXTRA_LABELS: Record<string, string> = { REASSIGNED: "Reassigned", CANCELLED: "Cancelled" };

export function statusLabel(status: string) {
  return STATUS_LABELS[status as ReportStatus] ?? EXTRA_LABELS[status] ?? status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, " ");
}

export function StatusChip({ status }: { status: string }) {
  const { icon: Icon, cls } = STATUS_MARK[status] ?? STATUS_MARK.SUBMITTED;
  return (
    <span className={`inline-flex min-h-6 shrink-0 items-center gap-1 whitespace-nowrap text-note font-semibold sm:gap-1.5 ${cls}`}>
      <Icon aria-hidden size={16} strokeWidth={1.75} className="shrink-0 text-(--mark,currentColor)" />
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
    // On a phone the number needs the whole width: the pin is left out, and it shrinks a little on the smallest ones.
    <span className={`inline-flex items-center whitespace-nowrap tabular-nums text-foreground ${large ? "hero-title gap-2 max-sm:text-[clamp(26px,8.2vw,36px)]" : "gap-1 font-mono text-note font-medium"}`}>
      <MapPin aria-hidden size={large ? 26 : 13} strokeWidth={large ? 2 : 1.75} className={`shrink-0 text-brand ${large ? "max-sm:hidden" : ""}`} />
      {value}
    </span>
  );
}

export function SampleTag() {
  return (
    <span className="inline-flex min-h-5 items-center rounded-md bg-warning-soft px-1.5 text-xs font-medium text-warning-ink" title="Demonstration data, not a real report">
      Sample
    </span>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 px-4 py-8 sm:py-10 text-center">
      <Leaf aria-hidden size={48} strokeWidth={1.25} className="sway text-brand" />
      <p className="card-title mt-2">{title}</p>
      {children && <div className="max-w-md text-base text-muted">{children}</div>}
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
          {subtitle && <p className="mt-1.5 text-base leading-[1.45] text-pretty text-muted">{subtitle}</p>}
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
    <div role={kind === "error" ? "alert" : "status"} className={`pop-in flex gap-2 rounded-2xl border px-4 py-3 text-sm leading-[1.45] ${style}`}>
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
