export const TRAVEL_MODES = ["car", "bike", "foot"] as const;
export type TravelMode = (typeof TRAVEL_MODES)[number];

export type Route = { distanceM: number; durationS: number; /** Longitude, latitude. */ line: [number, number][] };

/** The routing service takes the nearest road however far off it is. Further than this is not where the person asked for. */
export const MAX_SNAP_M = 1000;

/** Reads an answer of an OSRM server. `null` means that there is no way between the two places. */
export function parseRoute(body: unknown): Route | null {
  const b = body as { code?: string; routes?: { distance?: number; duration?: number; geometry?: { coordinates?: [number, number][] } }[]; waypoints?: { distance?: number }[] } | null;
  const r = b?.code === "Ok" ? b.routes?.[0] : undefined;
  const line = r?.geometry?.coordinates;
  if (!r || typeof r.distance !== "number" || typeof r.duration !== "number" || !Array.isArray(line) || line.length < 2) return null;
  if (b!.waypoints?.some((w) => (w.distance ?? 0) > MAX_SNAP_M)) return null;
  return { distanceM: Math.round(r.distance), durationS: Math.round(r.duration), line };
}

export function formatDistance(m: number): string {
  if (m < 995) return `${Math.round(m / 10) * 10} m`;
  return m < 9950 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 1000).toLocaleString("en-IN")} km`;
}

export function formatDuration(s: number): string {
  const min = Math.max(1, Math.round(s / 60));
  if (min < 60) return `${min} min`;
  return min % 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min / 60} h`;
}
