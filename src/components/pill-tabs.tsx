"use client";

import Link from "next/link";
import { useState } from "react";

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

/** Filter links in a capsule; the emerald pill glides to the chosen one. */
export function PillTabs({ label, items, current, className = "" }: { label: string; items: { href: string; label: string }[]; current: number; className?: string }) {
  const [shown, tap] = useTappedIndex(current, current);
  return (
    <nav aria-label={label} className={`rounded-full border border-border bg-surface p-1 shadow-[var(--shadow-sm)] ${className}`}>
      <div className="relative grid" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 rounded-full bg-brand-fill bg-(image:--gradient-button) shadow-[var(--shadow-button)] transition-[translate] duration-[420ms] ease-out"
          style={{ width: `${100 / items.length}%`, translate: `${Math.max(0, shown) * 100}% 0` }}
        />
        {items.map((t, i) => (
          <Link
            key={t.href}
            href={t.href}
            onNavigate={() => tap(i)}
            aria-current={i === current ? "page" : undefined}
            className={`relative rounded-full px-3 py-2.5 text-center text-sm font-semibold transition-colors duration-300 ${i === shown ? "text-button-ink" : "text-secondary hover:text-foreground"}`}
          >
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
