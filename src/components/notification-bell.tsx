"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Trash2, X } from "lucide-react";
import { api, ApiError } from "@/lib/client/api";
import { groupByReport, withoutReference, type Notice } from "@/lib/client/notification-groups";
import { fmtDate } from "./ui";
import { Button } from "@/components/button";

/** Older notifications shown under the newest one of a report. All of them are on the report's own page. */
const EARLIER = 4;

/** The time alone on the day of `other`, otherwise the date alone. */
function fmtShort(at: string, other: string) {
  const [day, time] = fmtDate(at).split(", ");
  return day === fmtDate(other).split(", ")[0] ? time : day.replace(/ \d{4}$/, "");
}

/**
 * Bell with the unread count; opens the notifications in a pop-up over the current screen, one entry per report.
 * Opening an entry marks everything in it as read. `unread` (entries, not messages) and `stamp` come from the
 * server and are kept fresh by LiveRefresh, so an open pop-up also reloads its list when something new arrives.
 */
export function NotificationBell({ unread, stamp }: { unread: number; stamp: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notice[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false); // "Clear all" was pressed and waits for a yes
  const [error, setError] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<{ items: Notice[] }>("/api/v1/notifications");
      setItems(data.items);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not load notifications.");
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(load, 0);
    return () => window.clearTimeout(t);
  }, [open, unread, stamp, load]);

  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  async function markRead(ids: number[] | "all") {
    setBusy(true);
    try {
      await api("/api/v1/notifications", { method: "PATCH", json: { ids } });
      const now = new Date().toISOString();
      setItems((list) => list?.map((n) => (ids === "all" || ids.includes(n.id) ? { ...n, readAt: n.readAt ?? now } : n)) ?? null);
      setError(null);
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not update notifications.");
    } finally {
      setBusy(false);
    }
  }

  async function clear(ids: number[] | "all") {
    setBusy(true);
    try {
      await api("/api/v1/notifications", { method: "DELETE", json: { ids } });
      setItems((list) => list?.filter((n) => ids !== "all" && !ids.includes(n.id)) ?? null);
      setError(null);
      panel.current?.focus(); // the button that was pressed is gone
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not clear notifications.");
    } finally {
      setBusy(false);
      setAsking(false);
    }
  }

  const groups = groupByReport(items ?? []);
  const hasUnread = items ? items.some((n) => !n.readAt) : unread > 0;
  const row = "flex min-w-0 flex-1 gap-3 py-3 pl-(--pad) pr-1 text-left";

  return (
    <div ref={root} className="sm:relative">
      <button
        ref={button}
        type="button"
        onClick={() => { setAsking(false); setOpen((o) => !o); }}
        className="relative flex h-10 w-10 items-center justify-center rounded-full bg-surface text-white transition-colors hover:bg-white/20"
        aria-label={`Notifications, ${unread} unread`}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Bell key={`bell-${unread}`} aria-hidden size={18} strokeWidth={2} className={unread > 0 ? "bell-ring" : undefined} />
        {unread > 0 && (
          <span key={`badge-${unread}`} className="badge-pop absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-lime px-1 text-center text-xs font-bold leading-[18px] text-night ring-2 ring-forest tabular-nums">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          ref={panel}
          role="dialog"
          aria-label="Notifications"
          tabIndex={-1}
          className="card card-solid drop-in absolute inset-x-3 top-[calc(100%+8px)] z-50 flex max-h-[min(70dvh,520px)] flex-col overflow-hidden shadow-[var(--shadow-float)] outline-none sm:left-auto sm:right-0 sm:w-[380px]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border py-2.5 pl-(--pad) pr-3">
            <h2 className="section-title">Notifications</h2>
            <button
              type="button"
              aria-label="Close notifications"
              className="flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-raised hover:text-foreground"
              onClick={() => {
                setOpen(false);
                button.current?.focus();
              }}
            >
              <X aria-hidden size={18} strokeWidth={2} />
            </button>
          </div>

          <div className="min-h-0 overflow-y-auto overscroll-contain" aria-live="polite">
            {error && <p role="alert" className="pad-x py-3 text-sm text-danger">{error}</p>}
            {!items && !error && <p className="px-4 py-8 text-center text-sm text-muted">Loading…</p>}
            {items?.length === 0 && (
              <div className="px-6 py-10 text-center">
                <p className="card-title">No notifications yet</p>
                <p className="mt-1 text-sm text-muted">Updates about your reports and tasks will appear here.</p>
              </div>
            )}
            {!!items?.length && (
              <ul className="divide-y divide-border">
                {groups.map((g) => {
                  const [latest, ...earlier] = g.notices;
                  const isUnread = g.unread.length > 0;
                  const about = g.referenceNo ? `report ${g.referenceNo}` : latest.message;
                  const body = (
                    <>
                      <span aria-hidden className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${isUnread ? "bg-brand-fill" : "bg-transparent"}`} />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline gap-x-2 text-[13px] text-muted">
                          {isUnread && <span className="sr-only">Unread: </span>}
                          {g.referenceNo && <span className="font-mono font-medium text-foreground">{g.referenceNo}</span>}
                          <time dateTime={latest.createdAt}>{fmtDate(latest.createdAt)}</time>
                        </span>
                        <span className={`mt-1 block text-base leading-[22px] ${isUnread ? "font-semibold" : ""}`}>{withoutReference(latest.message, g.referenceNo)}</span>
                        {earlier.length > 0 && (
                          <span className="mt-2 block space-y-1 border-l border-border-strong pl-3 text-[13px] text-muted">
                            <span className="sr-only">Earlier: </span>
                            {earlier.slice(0, EARLIER).map((n) => (
                              <span key={n.id} className="flex items-baseline justify-between gap-3">
                                <span className="min-w-0">{withoutReference(n.message, g.referenceNo)}</span>
                                <time dateTime={n.createdAt} className="shrink-0 tabular-nums">{fmtShort(n.createdAt, latest.createdAt)}</time>
                              </span>
                            ))}
                            {earlier.length > EARLIER && <span className="block">and {earlier.length - EARLIER} earlier</span>}
                          </span>
                        )}
                      </span>
                    </>
                  );
                  const read = () => {
                    if (isUnread) void markRead(g.unread);
                  };
                  return (
                    <li key={g.key} className="flex items-start transition-colors hover:bg-raised">
                      {g.href ? (
                        <Link href={g.href} className={row} onClick={() => { setOpen(false); read(); }}>{body}</Link>
                      ) : (
                        <button type="button" className={row} onClick={read}>{body}</button>
                      )}
                      <Button
                        type="button"
                        loading={busy}
                        aria-label={`Clear notifications: ${about}`}
                        title="Clear"
                        className="mr-3 mt-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                        onClick={() => clear(g.notices.map((n) => n.id))}
                      >
                        <Trash2 aria-hidden size={16} strokeWidth={1.75} />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {!!items?.length && asking && (
            <div role="group" aria-label="Confirm clearing" className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-2 pl-(--pad) pr-3">
              <p className="text-xs font-semibold">Clear all notifications? You can&apos;t undo this.</p>
              <div className="flex gap-2">
                <Button type="button" className="btn-secondary btn-sm" disabled={busy} onClick={() => { setAsking(false); panel.current?.focus(); }}>Cancel</Button>
                <Button type="button" autoFocus className="btn-danger btn-sm" loading={busy} onClick={() => clear("all")}>Yes, clear</Button>
              </div>
            </div>
          )}
          {!!items?.length && !asking && (
            <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2">
              <Button type="button" loading={busy} disabled={!hasUnread} className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-xs font-semibold text-brand hover:bg-raised disabled:opacity-50" onClick={() => markRead("all")}>
                Mark all as read
              </Button>
              <Button type="button" loading={busy} className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-xs font-semibold text-danger hover:bg-danger-soft" onClick={() => setAsking(true)}>
                Clear all
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
