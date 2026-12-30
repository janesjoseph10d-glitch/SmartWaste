import { drawBend, drawRim, type Slab } from "./lens";

// Beside the page, not in it: drawing never holds up the page, and a page that keeps moving never holds up the
// drawing (in the page itself Chrome only makes the picture file when nothing else is going on).
export type LensJob = { key: string; slab: Slab; scale: number; bends: boolean };
export type LensPictures = { key: string; rim: Blob; bend: Blob | null };

self.addEventListener("message", async ({ data: { key, slab, scale, bends } }: MessageEvent<LensJob>) => {
  const [rim, bend] = await Promise.all([drawRim(slab, scale).convertToBlob(), bends ? drawBend(slab).convertToBlob() : null]);
  self.postMessage({ key, rim, bend } satisfies LensPictures);
});
