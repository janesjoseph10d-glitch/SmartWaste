"use client";

import { useLinkStatus } from "next/link";
import { useEffect, useId, useState, useSyncExternalStore, type ComponentProps, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { Tick } from "./tick";

/** Turning circle. While it is inside a button or link, that element's own icon is hidden (globals.css). */
export function Spinner({ size = 16 }: { size?: number }) {
  return <LoaderCircle aria-hidden size={size} strokeWidth={2.25} className="spinner shrink-0" />;
}

// Forms disable all their buttons while busy; only the one that was pressed should show the spinner.
let lastPressed: string | null = null;
const listeners = new Set<() => void>();
function press(id: string) {
  lastPressed = id;
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/**
 * Button with a loader: pass `loading` while its work runs. It is disabled meanwhile, and shows the
 * spinner if it was the one pressed (or `always`, for work that also starts by itself).
 */
export function Button({ loading = false, always = false, disabled, onClick, children, ...rest }: ComponentProps<"button"> & { loading?: boolean; always?: boolean }) {
  const id = useId();
  const pressed = useSyncExternalStore(subscribe, () => lastPressed === id, () => false);
  const spin = loading && (always || pressed);
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      aria-busy={spin || undefined}
      onClick={(e) => {
        press(id);
        onClick?.(e);
      }}
    >
      {spin && <Spinner />}
      {children}
    </button>
  );
}

/**
 * Submit button of the sign-in and register forms. While it works it closes to a circle with a spinner; when it is
 * `done` the circle turns green with a tick. When `failures` goes up it opens again, says "Nope" and shakes;
 * `sent` tells a refused try from one that the page's own checks turned down, where it never closed.
 * The face moves inside the button, so the area to press stays still.
 * "Nope" is for the eye only; the form's own messages say what went wrong.
 */
export function NopeButton({ failures, sent, loading, done, children }: { failures: number; sent: boolean; loading: boolean; done: boolean; children: ReactNode }) {
  const state = done ? "is-done" : loading ? "is-busy" : failures ? `is-nope ${sent ? "was-sent" : ""}` : "";
  return (
    <button className={`btn-nope ${state}`} disabled={loading || done} aria-busy={loading || undefined}>
      {/* The key restarts the animation when one failure follows another. */}
      <span key={failures} className="btn-nope-face">
        <span className="btn-nope-label">{children}</span>
        <span aria-hidden className="btn-nope-no">Nope</span>
        {done ? <span className="btn-nope-mark"><Tick /></span> : loading && <span className="btn-nope-mark"><Spinner size={22} /></span>}
      </span>
    </button>
  );
}

/** Put inside a <Link>: spins from the tap until the next page is ready. */
export function LinkSpinner({ size }: { size?: number }) {
  return useLinkStatus().pending ? <Spinner size={size} /> : null;
}

/** Submit button for plain GET forms (filters), which load a new page. */
export function FilterButton({ className, children }: { className: string; children: ReactNode }) {
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    // Coming back with the browser's Back button can restore this page as it was left.
    const reset = () => setLoading(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  // Not `disabled`: disabling the button during its own click would cancel the submit.
  return (
    <button className={`${className} ${loading ? "pointer-events-none" : ""}`} aria-busy={loading || undefined} onClick={() => setLoading(true)}>
      {loading && <Spinner />}
      {children}
    </button>
  );
}

/** Downloads a file with a loader; a plain link gives no sign of when the file is ready. */
export function DownloadButton({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  const [state, setState] = useState<"idle" | "loading" | "failed">("idle");
  async function download() {
    setState("loading");
    try {
      const res = await fetch(href, { credentials: "same-origin" });
      if (!res.ok) throw new Error(String(res.status));
      const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "download";
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setState("idle");
    } catch {
      setState("failed");
    }
  }
  return (
    <span className="inline-flex flex-col gap-1">
      <Button type="button" className={className} loading={state === "loading"} onClick={download}>{children}</Button>
      {state === "failed" && <span role="alert" className="text-xs text-danger">Download failed. Try again.</span>}
    </span>
  );
}
