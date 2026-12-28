"use client";

import Link from "next/link";
import { useState } from "react";
import { useDroplet } from "@/lib/client/droplet";

/**
 * Index to show as selected: the tapped one at once, then whatever the page says when it arrives.
 * `page` identifies the page being shown; when it changes, the tap has been answered.
 */
export function useTappedIndex(current: number, page: string | number) {
  const [tapped, setTapped] = useState<number | null>(null);
  const [seen, setSeen] = useState(page);
  if (seen !== page) {
    setSeen(page);
    setTapped(null);
  }
  return [seen === page && tapped !== null ? tapped : current, setTapped] as const;
}

/** Filter links in a glass channel; the droplet slides to the chosen one. */
export function PillTabs({ label, items, current, className = "" }: { label: string; items: { href: string; label: string }[]; current: number; className?: string }) {
  const [shown, tap] = useTappedIndex(current, current);
  const { track, drop } = useDroplet(label, shown);
  return (
    <nav aria-label={label} className={className}>
      <div ref={track} className="glass-nav glass-tabs grid auto-cols-fr grid-flow-col">
        <span ref={drop} aria-hidden className="glass-drop" />
        {items.map((t, i) => (
          <Link key={t.href} href={t.href} onNavigate={() => tap(i)} aria-current={i === current ? "page" : undefined} data-on={i === shown || undefined} className="justify-center">
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
