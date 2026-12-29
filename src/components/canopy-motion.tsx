"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

/** What moves, in the order in which it starts: each is a layer of its own for the browser to draw. */
const ALL = "a b c light pollen";
/** Milliseconds between the first page having loaded and the first leaf stirring: time to draw the page itself. */
const QUIET = 2000;
/** True once everything moves. Later pages of the same visit start with it. */
let settled = false;

/**
 * Wakes the canopy. On the first page of a visit the leaves hang still until it has loaded, so that their motion does
 * not compete with the page itself, and then stir one after another. On later pages they move at once, and `opening`
 * lets them part.
 *
 * Pointer light, for mice only: the canopy shifts slightly with the pointer, and the glass panel under it
 * catches a soft highlight there. Runs only while the pointer moves, and never with reduced motion.
 */
export function CanopyMotion() {
  const anchor = useRef<HTMLSpanElement>(null);
  // Before the browser paints, so that parting leaves are never seen in their resting place first.
  useLayoutEffect(() => {
    const canvas = anchor.current?.parentElement;
    if (!settled || !canvas) return;
    canvas.setAttribute("data-awake", ALL);
    canvas.setAttribute("data-part", "");
  }, []);
  useEffect(() => {
    const canvas = anchor.current?.parentElement;
    if (settled || !canvas) return;
    let timer = 0;
    const parts = ALL.split(" ");
    const wake = (n: number) => {
      canvas.setAttribute("data-awake", parts.slice(0, n).join(" "));
      if (n < parts.length) timer = window.setTimeout(wake, 350, n + 1);
      else {
        settled = true;
        document.documentElement.setAttribute("data-settled", "");
      }
    };
    const start = () => {
      timer = window.setTimeout(wake, QUIET, 1);
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      window.removeEventListener("load", start);
      window.clearTimeout(timer);
    };
  }, []);
  useEffect(() => {
    const canvas = anchor.current?.parentElement;
    if (!canvas || !matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    let frame = 0;
    let to = { x: 0, y: 0 };
    const at = { x: 0, y: 0 };
    const step = () => {
      at.x += (to.x - at.x) * 0.07;
      at.y += (to.y - at.y) * 0.07;
      canvas.style.setProperty("--px", at.x.toFixed(4));
      canvas.style.setProperty("--py", at.y.toFixed(4));
      frame = Math.abs(to.x - at.x) + Math.abs(to.y - at.y) > 0.002 ? requestAnimationFrame(step) : 0;
    };
    const move = (e: PointerEvent) => {
      to = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 };
      frame ||= requestAnimationFrame(step);
      const pane = e.target instanceof Element ? e.target.closest<HTMLElement>(".card, .panel-brand") : null;
      if (!pane) return;
      const box = pane.getBoundingClientRect();
      pane.style.setProperty("--mx", `${Math.round(e.clientX - box.left)}px`);
      pane.style.setProperty("--my", `${Math.round(e.clientY - box.top)}px`);
    };
    addEventListener("pointermove", move, { passive: true });
    return () => {
      removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
    };
  }, []);
  return <span ref={anchor} hidden />;
}
