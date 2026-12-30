/** A place found by the search: a town, street, building or stop. */
export type Place = {
  id: string;
  name: string;
  /** What tells it apart from others of the same name: its kind, street and town. */
  detail: string;
  lat: number;
  lng: number;
  /** West, south, east, north, for places that are more than a point. */
  box?: [number, number, number, number];
};

const text = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 120) : "");
const num = (v: unknown, most: number) => (typeof v === "number" && Math.abs(v) <= most ? v : null);
/** Kinds that say nothing to a reader. */
const VAGUE = new Set(["", "yes", "unclassified", "residential", "local_authority", "administrative", "house"]);

/** Reads an answer of the Photon search service. Entries it cannot use are left out. */
export function parsePlaces(body: unknown): Place[] {
  const features = (body as { features?: unknown })?.features;
  if (!Array.isArray(features)) return [];
  const seen = new Set<string>();
  const places: Place[] = [];
  for (const feature of features) {
    const p = (feature?.properties ?? {}) as Record<string, unknown>;
    const at = feature?.geometry?.coordinates;
    const lng = num(at?.[0], 180);
    const lat = num(at?.[1], 90);
    const street = [text(p.housenumber), text(p.street)].filter(Boolean).join(" ");
    const name = text(p.name) || street;
    if (lat === null || lng === null || !name) continue;
    const kind = text(p.osm_value);
    const where = [street, text(p.district), text(p.city) || text(p.county), text(p.state), text(p.countrycode) === "IN" ? "" : text(p.country)];
    const area = [...new Set(where)].filter((x) => x && x !== name).join(", ");
    const detail = [VAGUE.has(kind) ? "" : kind.charAt(0).toUpperCase() + kind.slice(1).replaceAll("_", " "), area].filter(Boolean).join(" · ");
    const key = `${name}|${detail}`;
    if (seen.has(key)) continue;
    seen.add(key);
    // Photon gives the corners as west, north, east, south.
    const e = Array.isArray(p.extent) ? p.extent : [];
    const box = [num(e[0], 180), num(e[3], 90), num(e[2], 180), num(e[1], 90)];
    places.push({ id: `${text(p.osm_type)}${Number(p.osm_id) || places.length}`, name, detail, lat, lng, ...(box.every((v) => v !== null) ? { box: box as Place["box"] } : {}) });
  }
  return places;
}
