import { describe, expect, it } from "vitest";
import { BEND, edgeAt, rimWidth } from "@/lib/client/lens";

const slab = { width: 400, height: 200, radius: 24 };

describe("glass lens", () => {
  it("bends most near the edge and not at all where the rim meets the flat", () => {
    expect(Math.max(...BEND)).toBe(1);
    expect(BEND.indexOf(1)).toBeLessThan(BEND.length / 4);
    expect(BEND.at(-1)).toBeLessThan(0.02);
    expect(BEND.every((x) => x >= 0)).toBe(true);
  });
  it("points into the slab from every side", () => {
    expect(edgeAt(slab, 5, 100)).toEqual({ depth: 5, nx: 1, ny: 0 });
    expect(edgeAt(slab, 395, 100)).toEqual({ depth: 5, nx: -1, ny: 0 });
    expect(edgeAt(slab, 200, 5)).toEqual({ depth: 5, nx: 0, ny: 1 });
    expect(edgeAt(slab, 200, 195)).toEqual({ depth: 5, nx: 0, ny: -1 });
  });
  it("follows the round corners", () => {
    expect(edgeAt(slab, 1, 1).depth).toBeLessThan(0);
    const { nx, ny } = edgeAt(slab, 10, 10);
    expect(nx).toBeCloseTo(Math.SQRT1_2);
    expect(ny).toBeCloseTo(Math.SQRT1_2);
  });
  it("keeps the rim narrow on small panes, and where contents reach the edge", () => {
    expect(rimWidth(slab)).toBe(26);
    expect(rimWidth({ ...slab, height: 90 })).toBe(18);
    expect(rimWidth({ ...slab, full: true })).toBe(9);
  });
});
