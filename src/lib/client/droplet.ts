"use client";

import { useLayoutEffect, useRef } from "react";

type Span = { from: number; to: number };
type Axis = "x" | "y";
// Where each droplet was when its menu last unmounted: some pages have their own layout, so a menu is
// rebuilt on the way there, and its droplet should carry on from where it was.
const lastSeen = new Map<string, Span & { time: number }>();

/**
 * Slides the droplet from `old` to where it now is. The edge in front hurries and overshoots a little, the
 * one behind follows, so the glass stretches and gathers again. Worked out beforehand and played as a
 * transform: that keeps running smoothly while the next page is being drawn.
 */
function pour(drop: HTMLElement, old: Span, now: Span, axis: Axis) {
  const forward = now.from > old.from;
  const size = now.to - now.from;
  const lag = Math.min(1, (axis === "x" ? 80 : 36) / Math.abs(now.from - old.from)); // or it would cover every link on a long way
  const thin = axis === "x" ? 0.15 : 0.03;
  const steps = 32;
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const x = Math.min(1, t / 0.72) - 1;
    const front = 1 + 1.9 * x ** 3 + 0.9 * x ** 2;
    const back = front + ((t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2) - front) * lag;
    const from = old.from + (now.from - old.from) * (forward ? back : front);
    const to = old.to + (now.to - old.to) * (forward ? front : back);
    const move = `${(from + to - now.from - now.to) / 2}px`;
    const long = (to - from) / size;
    const across = 1 - Math.sin(Math.PI * t) * (thin - (thin / 3) * t ** 2);
    return { transform: axis === "x" ? `translateX(${move}) scale(${long}, ${across})` : `translateY(${move}) scale(${across}, ${long})` };
  });
  drop.animate(frames, { duration: 560 });
}

/**
 * One droplet of glass behind the chosen link of a menu, sliding to the next as soon as it is clicked.
 * Put `track` on a .glass-nav or .glass-side box and `drop` on a .glass-drop inside it; `shown` is the
 * position of the chosen link among the links in the box. `name` tells the menus apart.
 */
export function useDroplet(name: string, shown: number, axis: Axis = "x") {
  const track = useRef<HTMLDivElement>(null);
  const drop = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const box = track.current!;
    const el = drop.current!;
    const where = (): Span => {
      const a = el.getBoundingClientRect(); // as seen, so also half-way through a slide
      const b = box.getBoundingClientRect();
      return axis === "x" ? { from: a.left - b.left, to: a.right - b.left } : { from: a.top - b.top, to: a.bottom - b.top };
    };
    const settle = (slide: boolean) => {
      const link = box.querySelectorAll("a")[shown];
      if (!link?.offsetWidth) {
        delete box.dataset.ready; // no page of this menu is open, or the menu is hidden on this screen
        return;
      }
      const last = lastSeen.get(name);
      const old = box.dataset.ready ? where() : last && Date.now() - last.time < 1000 ? last : null;
      const from = axis === "x" ? link.offsetLeft : link.offsetTop;
      const now = { from, to: from + (axis === "x" ? link.offsetWidth : link.offsetHeight) };
      el.getAnimations().forEach((a) => a.cancel());
      el.style[axis === "x" ? "left" : "top"] = `${now.from}px`;
      el.style[axis === "x" ? "width" : "height"] = `${now.to - now.from}px`;
      box.dataset.ready = "true";
      if (slide && old && Math.abs(old.from - now.from) > 1 && !matchMedia("(prefers-reduced-motion: reduce)").matches) pour(el, old, now, axis);
    };
    settle(true);
    // Fonts arriving or the window changing size move the links; follow them without sliding.
    let first = true;
    const watch = new ResizeObserver(() => {
      if (!first) settle(false);
      first = false;
    });
    watch.observe(box);
    return () => {
      watch.disconnect();
      if (box.dataset.ready) lastSeen.set(name, { ...where(), time: Date.now() });
      else lastSeen.delete(name);
    };
  }, [name, shown, axis]);

  return { track, drop };
}
