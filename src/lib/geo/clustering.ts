import { EARTH_RADIUS_M, haversineMeters, type LatLng } from "./haversine";

// Spatial clustering for hotspot detection (SRS §5.3).
// DBSCAN is the default: it finds dense groups without a fixed cluster count and marks
// isolated reports as noise. K-Means is offered as a comparison mode.

export type Point = LatLng & { id: number };

export const NOISE = -1;

/**
 * Buckets points into cubes with sides of `size` metres, so that everything within that distance of a
 * point is in its own cube or one of the 26 around it. Cubes in space, not squares of latitude and
 * longitude, because those shrink towards the poles and break at the date line.
 */
function cubes(points: Point[], size: number) {
  const at = points.map((p) => {
    const lat = (p.lat * Math.PI) / 180;
    const lng = (p.lng * Math.PI) / 180;
    const r = EARTH_RADIUS_M / size;
    return [Math.cos(lat) * Math.cos(lng) * r, Math.cos(lat) * Math.sin(lng) * r, Math.sin(lat) * r].map(Math.floor);
  });
  const cells = new Map<string, number[]>();
  at.forEach(([x, y, z], i) => {
    const key = `${x},${y},${z}`;
    const cell = cells.get(key);
    if (cell) cell.push(i);
    else cells.set(key, [i]);
  });
  return (i: number): number[][] => {
    const [x, y, z] = at[i];
    const out: number[][] = [];
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dz = -1; dz <= 1; dz++) {
          const cell = cells.get(`${x + dx},${y + dy},${z + dz}`);
          if (cell?.length) out.push(cell);
        }
    return out;
  };
}

/**
 * DBSCAN over geographic points.
 * @param epsMeters  neighbourhood radius in metres (haversine distance)
 * @param minSamples minimum points in an eps-neighbourhood (including the point itself) for a core point
 * @returns label per input point (same order): 0..k-1 for clusters, -1 for noise
 */
export function dbscan(points: Point[], epsMeters: number, minSamples: number): number[] {
  if (!(epsMeters > 0)) throw new Error("epsMeters must be > 0");
  if (!Number.isInteger(minSamples) || minSamples < 1) throw new Error("minSamples must be an integer >= 1");

  const labels = new Array<number>(points.length).fill(NOISE);
  const size = epsMeters * 1.0001; // a hair wider, so rounding cannot push a neighbour two cubes away
  const near = cubes(points, size);
  // Points leave these once they are in a cluster, so a crowded spot is not measured again for each of its points.
  const free = cubes(points, size);
  const close = (i: number, j: number) => haversineMeters(points[i], points[j]) <= epsMeters;
  const isCore = (i: number) => {
    let count = 0;
    for (const cell of near(i)) for (const j of cell) if (close(i, j) && ++count >= minSamples) return true;
    return false;
  };

  let cluster = 0;
  for (let i = 0; i < points.length; i++) {
    if (labels[i] !== NOISE || !isCore(i)) continue;
    const queue = [i];
    for (let q = 0; q < queue.length; q++) {
      const p = queue[q];
      if (q > 0 && !isCore(p)) continue; // border point: belongs to the cluster but does not extend it
      for (const cell of free(p)) {
        let kept = 0;
        for (const j of cell) {
          if (close(p, j)) {
            labels[j] = cluster;
            if (j !== i) queue.push(j);
          } else cell[kept++] = j;
        }
        cell.length = kept;
      }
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
      // Not Math.max(...list): that fails once a cluster has tens of thousands of reports.
      const radiusM = pts.reduce((max, p) => Math.max(max, haversineMeters(centroid, p)), 0);
      return { label, pointIds: pts.map((p) => p.id), centroid, radiusM };
    });
}
