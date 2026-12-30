import "server-only";
import { AppError } from "@/lib/errors";
import type { LatLng } from "@/lib/geo/haversine";
import { parsePlaces, type Place } from "@/lib/geo/places";
import { parseRoute, type Route, type TravelMode } from "@/lib/geo/routes";
import { checkRateLimit } from "@/lib/rate-limit";

// Place search and directions, asked for by this server and not by the browser: the services never see who
// is asking, and their limits can be kept for the whole site. Both run on OpenStreetMap data and need no key.
//   Photon       free for fair use; made for search while typing (OpenStreetMap's own search forbids that)
//   OSRM/FOSSGIS free, at most one request a second for the whole site
const env = (name: string, fallback: string) => (process.env[name]?.trim() || fallback).replace(/\/+$/, "");
const geocoder = () => env("GEOCODER_URL", "https://photon.komoot.io");
const router = () => env("ROUTING_URL", "https://routing.openstreetmap.de");
/** Both services ask for a name they can recognise. */
const agent = () => env("MAP_SERVICES_USER_AGENT", "civic-waste-report-map/1.0");

const busy = (what: string) => new AppError(503, `${what} is busy right now. Please try again in a moment.`, undefined, "MAP_SERVICE_BUSY");

async function ask(url: string, what: string, init: RequestInit): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, headers: { "user-agent": agent(), accept: "application/json" }, signal: AbortSignal.timeout(8000) });
    // OSRM explains "no route" in the body of a 400.
    if (res.ok || res.status === 400) return await res.json();
  } catch (e) {
    console.error(`[map] ${what}:`, e instanceof Error ? e.message : e);
    throw new AppError(502, `${what} did not answer. Check your connection and try again.`, undefined, "MAP_SERVICE_DOWN");
  }
  console.error(`[map] ${what}: status ${res.status}`);
  throw res.status === 429 ? busy(what) : new AppError(502, `${what} is not available right now. Please try again later.`, undefined, "MAP_SERVICE_DOWN");
}

export async function searchPlaces(q: string, near: LatLng): Promise<Place[]> {
  // About 11 km: close enough to put nearby places first, and people in one town share the stored answers.
  const url = `${geocoder()}/api/?${new URLSearchParams({ q, lat: near.lat.toFixed(1), lon: near.lng.toFixed(1), limit: "8", lang: "en" })}`;
  return parsePlaces(await ask(url, "Place search", { next: { revalidate: 86_400 } } as RequestInit)).slice(0, 6);
}

/** Waits for a free second. Several people asking at once queue up for a moment instead of being refused. */
async function takeTurn() {
  for (let tries = 0; tries < 4; tries++) {
    try {
      return await checkRateLimit("map:route:turn", 1, 1000);
    } catch (e) {
      if (!(e instanceof AppError) || e.status !== 429) throw e;
      await new Promise((r) => setTimeout(r, 600 + Math.random() * 500));
    }
  }
  throw busy("Directions");
}

/** Never stored: the start is often where the person is standing. */
export async function findRoute(from: LatLng, to: LatLng, mode: TravelMode): Promise<Route | null> {
  await takeTurn();
  const at = (p: LatLng) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`;
  const url = `${router()}/routed-${mode}/route/v1/driving/${at(from)};${at(to)}?overview=full&geometries=geojson&steps=false`;
  return parseRoute(await ask(url, "Directions", { cache: "no-store" }));
}
