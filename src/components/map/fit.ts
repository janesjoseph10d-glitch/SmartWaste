import { LngLatBounds, type Map as MapLibreMap } from "maplibre-gl";

/** Room for what floats over the map: a panel on the left of a wide map, a sheet at the bottom of a narrow one. */
function room(map: MapLibreMap, panel: boolean) {
  const { clientWidth: w, clientHeight: h } = map.getContainer();
  const wide = w >= 620;
  const sheet = map.getContainer().parentElement?.querySelector<HTMLElement>(".map-panel")?.offsetHeight ?? h * 0.35;
  return {
    top: panel && !wide ? 40 : Math.min(76, h * 0.2),
    bottom: panel && !wide ? Math.min(sheet + 50, h - 110) : Math.min(44, h * 0.12),
    left: panel && wide ? 380 : Math.min(40, w * 0.1),
    right: Math.min(72, w * 0.18),
  };
}

export function fitTo(map: MapLibreMap, points: [number, number][], panel = false) {
  if (!points.length) return;
  const box = new LngLatBounds(points[0], points[0]);
  points.forEach((p) => box.extend(p));
  map.fitBounds(box, { padding: room(map, panel), maxZoom: 16, duration: 900 });
}

export function goTo(map: MapLibreMap, at: { lat: number; lng: number; box?: [number, number, number, number] }, panel = false) {
  if (at.box) map.fitBounds(at.box, { padding: room(map, panel), maxZoom: 17, duration: 1200 });
  else map.flyTo({ center: at, zoom: Math.max(map.getZoom(), 16), padding: { top: 0, right: 0, bottom: 0, left: 0 }, duration: 1200 });
}
