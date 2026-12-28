"use client";

import { CheckCircle2, X } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Pop-up notification that slides in from the top of the screen and closes itself.
 * Announced to screen readers through role="status".
 */
export function Toast({ title, children, duration = 7000, onClose }: { title: string; children?: React.ReactNode; duration?: number; onClose?: () => void }) {
  const [shown, setShown] = useState(false); // drives the slide/fade
  const [leaving, setLeaving] = useState(false);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    const enter = requestAnimationFrame(() => setShown(true));
    const timer = setTimeout(() => setLeaving(true), duration);
    return () => {
      cancelAnimationFrame(enter);
      clearTimeout(timer);
    };
  }, [duration]);

  // Play the exit animation, then unmount.
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => {
      setOpen(false);
      onClose?.();
    }, 300);
    return () => clearTimeout(t);
  }, [leaving, onClose]);

  if (!open) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-3 pt-[max(12px,env(safe-area-inset-top))]">
      <div
        role="status"
        aria-live="polite"
        className={`on-light pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-[20px] bg-surface p-4 shadow-[var(--shadow-float)] ring-1 ring-brand/15 transition-[transform,opacity] duration-300 ease-out ${shown && !leaving ? "translate-y-0 opacity-100" : "-translate-y-6 opacity-0"}`}
      >
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-fill text-white">
          <CheckCircle2 size={22} strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1 pt-0.5">
          <p className="text-[15px] font-bold text-foreground">{title}</p>
          {children && <div className="mt-0.5 text-sm text-secondary">{children}</div>}
        </div>
        <button type="button" onClick={() => setLeaving(true)} className="-m-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-raised hover:text-foreground" aria-label="Close notification">
          <X aria-hidden size={18} strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
