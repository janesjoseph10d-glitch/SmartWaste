"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Alert } from "./ui";

/** Message at the top of a form. Long forms are sent from a button far below it, so it scrolls into view when it appears. */
export function FormMessage({ kind, children }: { kind: "error" | "success"; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const { top, bottom } = el.getBoundingClientRect();
    // 80 px: the page header covers the top of the screen.
    if (top < 80 || bottom > window.innerHeight) el.scrollIntoView({ block: "center" });
  }, []);
  return <div ref={ref}><Alert kind={kind}>{children}</Alert></div>;
}
