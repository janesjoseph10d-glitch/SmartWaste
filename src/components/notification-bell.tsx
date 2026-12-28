"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Trash2, X } from "lucide-react";
import { api, ApiError } from "@/lib/client/api";
import { fmtDate } from "./ui";
import { Button } from "@/components/button";

type Item = { id: number; message: string; readAt: string | null; createdAt: string; href: string | null; report: { referenceNo: string } | null };

/**
 * Bell with the unread count; opens the notifications in a pop-up over the current screen.
 * Opening a notification marks it as read. `unread` comes from the server and is kept fresh by
 * LiveRefresh, so an open pop-up also reloads its list when something new arrives.
 */
export function NotificationBell({ unread }: { unread: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false); // "Clear all" was pressed and waits for a yes
  const [error, setError] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<{ items: Item[] }>("/api/v1/notifications");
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
  }, [open, unread, load]);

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
          <span key={`badge-${unread}`} className="badge-pop absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-lime px-1 text-center text-[11px] font-bold leading-[18px] text-night ring-2 ring-forest tabular-nums">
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
          className="card glass-float drop-in absolute inset-x-3 top-[calc(100%+8px)] z-50 flex max-h-[min(70dvh,520px)] flex-col overflow-hidden shadow-[var(--shadow-float)] outline-none sm:left-auto sm:right-0 sm:w-[380px]"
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
                <p className="text-sm font-medium">No notifications yet</p>
                <p className="mt-1 text-xs text-muted">Updates about your reports and tasks will appear here.</p>
              </div>
            )}
            {!!items?.length && (
              <ul className="divide-y divide-border">
                {items.map((n) => {
                  const body = (
                    <>
                      <span aria-hidden className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.readAt ? "bg-transparent" : "bg-brand-fill"}`} />
                      <span className="min-w-0">
                        <span className={`block text-sm ${n.readAt ? "" : "font-semibold"}`}>
                          {!n.readAt && <span className="sr-only">Unread: </span>}
                          {n.message}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted">{fmtDate(n.createdAt)}{n.report ? ` · ${n.report.referenceNo}` : ""}</span>
                      </span>
                    </>
                  );
                  const read = () => {
                    if (!n.readAt) void markRead([n.id]);
                  };
                  return (
                    <li key={n.id} className="flex items-start transition-colors hover:bg-raised">
                      {n.href ? (
                        <Link href={n.href} className={row} onClick={() => { setOpen(false); read(); }}>{body}</Link>
                      ) : (
                        <button type="button" className={row} onClick={read}>{body}</button>
                      )}
                      <Button
                        type="button"
                        loading={busy}
                        aria-label={`Clear notification: ${n.message}`}
                        title="Clear"
                        className="mr-3 mt-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                        onClick={() => clear([n.id])}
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
