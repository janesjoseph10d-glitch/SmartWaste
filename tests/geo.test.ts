import { describe, expect, it } from "vitest";
import { dbscan, kmeans, NOISE, summariseClusters, type Point } from "@/lib/geo/clustering";
import { boundingBox, haversineMeters, isValidCoordinate } from "@/lib/geo/haversine";

// ~1 m in degrees of latitude
const M = 1 / 111_320;
const near = (id: number, lat: number, lng: number, dy = 0, dx = 0): Point => ({ id, lat: lat + dy * M, lng: lng + dx * M });

describe("haversine", () => {
  it("is zero for the same point", () => {
    expect(haversineMeters({ lat: 10, lng: 76 }, { lat: 10, lng: 76 })).toBe(0);
  });
  it("matches a known distance (Kochi → Thrissur ≈ 72 km)", () => {
    const d = haversineMeters({ lat: 9.9816, lng: 76.2999 }, { lat: 10.5276, lng: 76.2144 });
    expect(d).toBeGreaterThan(60_000);
    expect(d).toBeLessThan(65_000);
  });
  it("validates coordinates", () => {
    expect(isValidCoordinate(9.98, 76.3)).toBe(true);
    expect(isValidCoordinate(91, 0)).toBe(false);
    expect(isValidCoordinate(Number.NaN, 0)).toBe(false);
    expect(isValidCoordinate("9", 76)).toBe(false);
  });
  it("bounding box contains points within the radius", () => {
    const c = { lat: 9.98, lng: 76.3 };
    const b = boundingBox(c, 100);
    const p = near(0, c.lat, c.lng, 0, 90);
    expect(p.lat).toBeGreaterThanOrEqual(b.minLat);
    expect(p.lng).toBeLessThanOrEqual(b.maxLng);
  });
});

describe("DBSCAN", () => {
  const A = [0, 1, 2, 3].map((i) => near(i, 9.98, 76.3, i * 20, 0));
  const B = [4, 5, 6].map((i) => near(i, 10.0, 76.32, 0, (i - 4) * 30));
  const lone = near(7, 9.95, 76.25);

  it("finds two dense groups and marks the isolated report as noise", () => {
    const labels = dbscan([...A, ...B, lone], 100, 3);
    expect(new Set(labels.slice(0, 4)).size).toBe(1);
    expect(new Set(labels.slice(4, 7)).size).toBe(1);
    expect(labels[0]).not.toBe(labels[4]);
    expect(labels[7]).toBe(NOISE);
  });

  it("returns all noise when no group reaches minSamples", () => {
    expect(dbscan([...B, lone], 100, 5).every((l) => l === NOISE)).toBe(true);
  });

  it("handles empty input and rejects bad parameters", () => {
    expect(dbscan([], 100, 3)).toEqual([]);
    expect(() => dbscan(A, 0, 3)).toThrow();
  });

  it("summarises clusters with centroid and member ids", () => {
    const pts = [...A, ...B, lone];
    const s = summariseClusters(pts, dbscan(pts, 100, 3));
    expect(s).toHaveLength(2);
    const a = s.find((c) => c.pointIds.includes(0))!;
    expect(a.pointIds.sort()).toEqual([0, 1, 2, 3]);
    expect(haversineMeters(a.centroid, A[0])).toBeLessThan(60);
  });
});

describe("K-Means", () => {
  it("is deterministic and assigns every point", () => {
    const pts = [...[0, 1, 2].map((i) => near(i, 9.98, 76.3, i * 10)), ...[3, 4, 5].map((i) => near(i, 10.05, 76.35, i * 10))];
    const a = kmeans(pts, 2);
    expect(a).toEqual(kmeans(pts, 2));
    expect(a.every((l) => l >= 0)).toBe(true);
    expect(a[0]).toBe(a[2]);
    expect(a[0]).not.toBe(a[3]);
  });
});

describe("DBSCAN at scale", () => {
  /** The textbook version, comparing every pair. */
  function plain(points: Point[], eps: number, min: number) {
    const labels = points.map(() => NOISE);
    const near = (i: number) => points.flatMap((p, j) => (haversineMeters(points[i], p) <= eps ? [j] : []));
    let c = 0;
    points.forEach((_, i) => {
      if (labels[i] !== NOISE || near(i).length < min) return;
      const queue = [i];
      labels[i] = c;
      for (const p of queue) {
        const n = near(p);
        if (n.length >= min) for (const j of n) if (labels[j] === NOISE) labels[queue[queue.push(j) - 1]] = c;
      }
      c++;
    });
    return labels;
  }
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  it.each([[9.98, 76.3], [0, 179.9999], [89.999, 0]])("gives the same clusters as comparing every pair, near %f, %f", (lat, lng) => {
    for (let round = 0; round < 10; round++) {
      const pts = Array.from({ length: 150 }, (_, id) => {
        const x = lng + rand() * 0.02;
        return { id, lat: Math.min(90, lat + rand() * 0.02), lng: x > 180 ? x - 360 : x };
      });
      for (const [eps, min] of [[60, 1], [100, 3], [250, 5]]) expect(dbscan(pts, eps, min)).toEqual(plain(pts, eps, min));
    }
  });

  it("handles 150,000 reports on one spot", () => {
    const pts = Array.from({ length: 150_000 }, (_, id) => near(id, 9.98, 76.3, rand() * 50, rand() * 50));
    const labels = dbscan(pts, 100, 5);
    expect(new Set(labels)).toEqual(new Set([0]));
    const [c] = summariseClusters(pts, labels);
    expect(c.radiusM).toBeLessThan(60);
  }, 20_000);
});
