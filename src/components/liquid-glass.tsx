"use client";

import { useEffect } from "react";
import { rimWidth, type Slab } from "@/lib/client/lens";
import type { LensJob, LensPictures } from "@/lib/client/lens-worker";

const SVG = "http://www.w3.org/2000/svg";
const PANES = ".on-dark :is(.card, .panel-brand, .glass-bar):not(.card-solid)";
/** Taller panes (long tables, the privacy text) have a lit rim that does not bend: a lens is worked out again for all of
 * the pane on every frame. */
const TALL = 1600;
/** And beyond this they keep the plain rim, whose picture would be too large. */
const TALLEST = 6000;

type Lens = { id: string; rim: string; bend: string; filter: SVGElement };
/** `want` is the lens a pane should have, `held` the one it has. They differ while one is being drawn. */
type Pane = { want: string; held: string; timer: number };

/**
 * Turns every card, and the tab bar, into a slab of glass: draws the light on its rim and, where the browser can, bends the
 * leaves behind the rim. Both depend on the size of the card, so they are made once per size and shared.
 * Safari and Firefox cannot use an SVG filter as a backdrop; there the rim is lit but does not bend.
 * Without this script, or in a browser too old for it, a card has the simpler rim from gradients.css.
 */
export function LiquidGlass() {
  useEffect(() => {
    if (typeof OffscreenCanvas === "undefined") return;
    const bends = /Chrome\//.test(navigator.userAgent); // Chrome on iPhones says CriOS, and is Safari inside
    const scale = Math.min(2, devicePixelRatio || 1);
    const defs = document.createElementNS(SVG, "svg");
    defs.setAttribute("aria-hidden", "true");
    defs.setAttribute("style", "position:absolute;width:0;height:0");
    const worker = new Worker(new URL("../lib/client/lens-worker.ts", import.meta.url), { type: "module" });
    const waiting = new Map<string, (pictures: LensPictures) => void>();
    worker.onmessage = ({ data }: MessageEvent<LensPictures>) => {
      waiting.get(data.key)?.(data);
      waiting.delete(data.key);
    };
    const draw = (job: LensJob) =>
      new Promise<LensPictures>((done) => {
        waiting.set(job.key, done);
        worker.postMessage(job);
      });
    const lenses = new Map<string, { lens: Promise<Lens>; users: number }>();
    const panes = new Map<HTMLElement, Pane>();
    let stopped = false;

    const make = async (key: string, slab: Slab): Promise<Lens> => {
      const tall = slab.height > TALL;
      const pictures = await draw({ key, slab, scale: tall ? 1 : scale, bends: bends && !tall });
      const rim = URL.createObjectURL(pictures.rim);
      // Ready to paint before the plain rim goes, or the pane is without one for a moment.
      const ready = new Image();
      ready.src = rim;
      await ready.decode().catch(() => {});
      const bend = pictures.bend ? URL.createObjectURL(pictures.bend) : "";
      const id = `lens-${key}`;
      const filter = document.createElementNS(SVG, "filter");
      const put = (el: Element, attrs: Record<string, string | number>) => Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
      put(filter, { id, x: 0, y: 0, width: slab.width, height: slab.height, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" });
      if (bend) {
        const image = document.createElementNS(SVG, "feImage");
        put(image, { href: bend, x: 0, y: 0, width: slab.width, height: slab.height, preserveAspectRatio: "none", result: "bend" });
        const shift = document.createElementNS(SVG, "feDisplacementMap");
        put(shift, { in: "SourceGraphic", in2: "bend", scale: rimWidth(slab) * 5, xChannelSelector: "R", yChannelSelector: "G" });
        filter.append(image, shift);
        defs.append(filter);
      }
      return { id, rim, bend, filter };
    };
    const release = (key: string) => {
      const entry = lenses.get(key);
      if (!entry || --entry.users > 0) return;
      lenses.delete(key);
      void entry.lens.then((lens) => {
        lens.filter.remove();
        URL.revokeObjectURL(lens.rim);
        if (lens.bend) URL.revokeObjectURL(lens.bend);
      });
    };
    const bare = (pane: HTMLElement) => {
      pane.removeAttribute("data-slab");
      pane.style.removeProperty("--rim");
      pane.style.removeProperty("--lens");
    };
    const fit = async (pane: HTMLElement) => {
      const seen = panes.get(pane);
      if (!seen) return;
      const style = getComputedStyle(pane);
      const [width, height] = [pane.offsetWidth, pane.offsetHeight];
      const slab = {
        width,
        height,
        radius: Math.min(parseFloat(style.borderTopLeftRadius) || 0, width / 2, height / 2), // a capsule asks for far more
        full: parseFloat(style.paddingTop) < 8 && !pane.matches(".glass-bar"),
      };
      const ok = slab.width > 40 && slab.height > 40 && slab.height <= TALLEST;
      const key = ok ? `${slab.width}x${slab.height}x${slab.radius}${slab.full ? "-full" : ""}` : "";
      seen.want = key;
      if (key) {
        // Counted from here on, so that it is not cleared away while it is being drawn.
        const entry = lenses.get(key) ?? { lens: make(key, slab), users: 0 };
        entry.users++;
        lenses.set(key, entry);
        const lens = await entry.lens;
        if (stopped || panes.get(pane) !== seen || seen.want !== key) return release(key);
        pane.style.setProperty("--rim", `url("${lens.rim}")`);
        if (lens.bend) pane.style.setProperty("--lens", `url("#${lens.id}")`);
        pane.setAttribute("data-slab", "");
      } else bare(pane);
      if (seen.held) release(seen.held);
      seen.held = key;
    };
    const sizes = new ResizeObserver((entries) => {
      for (const { target } of entries) {
        const pane = target as HTMLElement;
        const seen = panes.get(pane);
        if (!seen) continue;
        if (!seen.want) void fit(pane);
        else if (!seen.want.startsWith(`${pane.offsetWidth}x${pane.offsetHeight}x`) || seen.timer) {
          // Growing or shrinking: plain glass until it has stopped, rather than a new lens for every frame.
          bare(pane);
          window.clearTimeout(seen.timer);
          seen.timer = window.setTimeout(() => {
            seen.timer = 0;
            void fit(pane);
          }, 120);
        }
      }
    });
    const look = () => {
      for (const [pane, { held, timer }] of panes) {
        if (pane.isConnected) continue;
        window.clearTimeout(timer);
        sizes.unobserve(pane);
        panes.delete(pane);
        if (held) release(held);
      }
      for (const pane of document.querySelectorAll<HTMLElement>(PANES)) {
        if (panes.has(pane)) continue;
        panes.set(pane, { want: "", held: "", timer: 0 });
        sizes.observe(pane);
      }
    };
    const changes = new MutationObserver(look);
    // After the first page has loaded, so that it is not held up.
    const start = () => {
      if (stopped) return;
      document.body.append(defs);
      look();
      changes.observe(document.body, { childList: true, subtree: true });
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      stopped = true;
      window.removeEventListener("load", start);
      changes.disconnect();
      sizes.disconnect();
      for (const [pane, { held, timer }] of panes) {
        window.clearTimeout(timer);
        bare(pane);
        if (held) release(held);
      }
      defs.remove();
      worker.terminate();
    };
  }, []);
  return null;
}
