"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** How far the page has to move one way before the bar answers, so that a resting finger does not make it flicker. */
const STEP = 10;

/**
 * Header on the top edge. It slides away while the reader moves down the page and is back as soon as they turn
 * around. It stays while something in it is open or has the keyboard's focus. The look, and what happens when the
 * page is pulled past its top, is in glass.css (.top-bar).
 */
export function TopBar({ children }: { children: ReactNode }) {
  const bar = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = bar.current!;
    // Pulling the page past either end does not count as moving.
    const place = () => Math.min(Math.max(0, window.scrollY), Math.max(0, document.documentElement.scrollHeight - window.innerHeight));
    let turn = place(); // where the page last changed direction
    let last = turn;
    let down = true;
    const inUse = () => !!el.querySelector('[aria-expanded="true"], :focus-visible');
    const show = () => el.removeAttribute("data-away");
    const onScroll = () => {
      const y = place();
      if (y === last) return;
      if (y > last !== down) {
        down = y > last;
        turn = last;
      }
      last = y;
      if (y <= el.offsetHeight || (!down && turn - y >= STEP)) show();
      else if (down && y - turn >= STEP && !inUse()) el.setAttribute("data-away", "");
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("focusin", show);
    return () => {
      window.removeEventListener("scroll", onScroll);
      el.removeEventListener("focusin", show);
    };
  }, []);

  return (
    <header ref={bar} className="brand-band top-bar sticky top-0 z-40 pt-[env(safe-area-inset-top)]">
      {children}
    </header>
  );
}
