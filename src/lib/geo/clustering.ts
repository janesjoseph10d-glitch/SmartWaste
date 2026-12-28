import { haversineMeters, type LatLng } from "./haversine";

// Spatial clustering for hotspot detection (SRS §5.3).
// DBSCAN is the default: it finds dense groups without a fixed cluster count and marks
// isolated reports as noise. K-Means is offered as a comparison mode.

export type Point = LatLng & { id: number };

export const NOISE = -1;

/**
 * DBSCAN over geographic points.
 * @param epsMeters  neighbourhood radius in metres (haversine distance)
 * @param minSamples minimum points in an eps-neighbourhood (including the point itself) for a core point
 * @returns label per input point (same order): 0..k-1 for clusters, -1 for noise
 */
export function dbscan(points: Point[], epsMeters: number, minSamples: number): number[] {
  if (!(epsMeters > 0)) throw new Error("epsMeters must be > 0");
  if (!Number.isInteger(minSamples) || minSamples < 1) throw new Error("minSamples must be an integer >= 1");

  const n = points.length;
  const labels = new Array<number>(n).fill(-2); // -2 = unvisited
  const neighbours = (i: number) => {
    const out: number[] = [];
    for (let j = 0; j < n; j++) if (haversineMeters(points[i], points[j]) <= epsMeters) out.push(j);
    return out;
  };

  let cluster = 0;
  for (let i = 0; i < n; i++) {
    if (labels[i] !== -2) continue;
    const nb = neighbours(i);
    if (nb.length < minSamples) {
      labels[i] = NOISE;
      continue;
    }
    labels[i] = cluster;
    const queue = nb.filter((j) => j !== i);
    while (queue.length) {
      const j = queue.shift()!;
      if (labels[j] === NOISE) labels[j] = cluster; // border point
      if (labels[j] !== -2) continue;
      labels[j] = cluster;
      const nbj = neighbours(j);
      if (nbj.length >= minSamples) for (const k of nbj) if (labels[k] === -2 || labels[k] === NOISE) queue.push(k);
    }
    cluster++;
  }
  return labels;
}

/**
 * K-Means (k-means++ seeding, deterministic seed) on lat/lng with an equirectangular
 * projection so that distances are approximately metric at city scale.
 */
export function kmeans(points: Point[], k: number, maxIter = 100, seed = 42): number[] {
  const n = points.length;
  if (n === 0) return [];
  if (!Number.isInteger(k) || k < 1) throw new Error("k must be an integer >= 1");
  k = Math.min(k, n);

  const lat0 = (points.reduce((s, p) => s + p.lat, 0) / n) * (Math.PI / 180);
  const xy = points.map((p) => [p.lng * Math.cos(lat0), p.lat]);
  let s = seed;
  const rand = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const d2 = (a: number[], b: number[]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;

  const centers: number[][] = [xy[Math.floor(rand() * n)]];
  while (centers.length < k) {
    const dist = xy.map((p) => Math.min(...centers.map((c) => d2(p, c))));
    const total = dist.reduce((a, b) => a + b, 0);
    if (total === 0) break;
    let r = rand() * total;
    let idx = 0;
    while (idx < n - 1 && (r -= dist[idx]) > 0) idx++;
    centers.push(xy[idx]);
  }

  const labels = new Array<number>(n).fill(0);
  for (let iter = 0; iter < maxIter; iter++) {
    let changed = false;
    for (let i = 0; i < n; i++) {
      let best = 0;
      for (let c = 1; c < centers.length; c++) if (d2(xy[i], centers[c]) < d2(xy[i], centers[best])) best = c;
      if (labels[i] !== best) {
        labels[i] = best;
        changed = true;
      }
    }
    for (let c = 0; c < centers.length; c++) {
      const members = xy.filter((_, i) => labels[i] === c);
      if (members.length)
        centers[c] = [
          members.reduce((a, m) => a + m[0], 0) / members.length,
          members.reduce((a, m) => a + m[1], 0) / members.length,
        ];
    }
    if (!changed && iter > 0) break;
  }
  return labels;
}

export type ClusterSummary = {
  label: number;
  pointIds: number[];
  centroid: LatLng;
  radiusM: number;
};

/** Groups labelled points into clusters with centroid and max distance to centroid. Noise is excluded. */
export function summariseClusters(points: Point[], labels: number[]): ClusterSummary[] {
  const groups = new Map<number, Point[]>();
  points.forEach((p, i) => {
    if (labels[i] === NOISE) return;
    const g = groups.get(labels[i]) ?? [];
    g.push(p);
    groups.set(labels[i], g);
  });
  return [...groups.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([label, pts]) => {
      const centroid = {
        lat: pts.reduce((s, p) => s + p.lat, 0) / pts.length,
        lng: pts.reduce((s, p) => s + p.lng, 0) / pts.length,
      };
      const radiusM = Math.max(0, ...pts.map((p) => haversineMeters(centroid, p)));
      return { label, pointIds: pts.map((p) => p.id), centroid, radiusM };
    });
}
