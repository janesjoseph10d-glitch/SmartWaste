"use client";

import { useEffect, useRef } from "react";

/**
 * Pointer light, for mice only: the canopy shifts slightly with the pointer, and the glass panel under it
 * catches a soft highlight there. Runs only while the pointer moves, and never with reduced motion.
 */
export function CanopyMotion() {
  const anchor = useRef<HTMLSpanElement>(null);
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
