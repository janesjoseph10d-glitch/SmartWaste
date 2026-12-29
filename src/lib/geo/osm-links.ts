import type { LatLng } from "./haversine";

// Six decimals is about 10 cm, and never turns into exponent notation.
const at = (p: LatLng) => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;

/** The place on openstreetmap.org, with a marker on it. */
export function osmPlaceLink({ lat, lng }: LatLng): string {
  return `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=18/${lat.toFixed(6)}/${lng.toFixed(6)}`;
}

/** Driving directions on openstreetmap.org. Without `from`, the person fills in the start there. */
export function osmDirectionsLink(to: LatLng, from?: LatLng): string {
  return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${from ? at(from) : ""};${at(to)}`;
}
