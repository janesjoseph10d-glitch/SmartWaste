import { describe, expect, it } from "vitest";
import type { StyleSpecification } from "maplibre-gl";
import { inGreen } from "@/components/map/styles";
import { parsePlaces } from "@/lib/geo/places";
import { formatDistance, formatDuration, parseRoute } from "@/lib/geo/routes";
import { placeSearchSchema, reportPatchSchema, routeSchema, wardPatchSchema, wardSchema } from "@/lib/validation";

const feature = (properties: object, coordinates: unknown = [76.3175, 9.9673]) => ({ type: "Feature", properties, geometry: { type: "Point", coordinates } });

describe("place search answers", () => {
  it("names a place and says what tells it apart", () => {
    const [stop] = parsePlaces({ features: [feature({ osm_type: "N", osm_id: 1, osm_value: "bus_stop", name: "Vyttila", street: "PT Paul Lane", district: "Vyttila", city: "Ernakulam", state: "Kerala", country: "India", countrycode: "IN" })] });
    expect(stop).toEqual({ id: "N1", name: "Vyttila", detail: "Bus stop · PT Paul Lane, Ernakulam, Kerala", lat: 9.9673, lng: 76.3175 });
  });
  it("puts the corners of an area in map order", () => {
    const [area] = parsePlaces({ features: [feature({ name: "Vyttila", extent: [76.31, 9.98, 76.33, 9.95] })] });
    expect(area.box).toEqual([76.31, 9.95, 76.33, 9.98]);
  });
  it("uses the address of a building without a name, and shows places that look the same once", () => {
    const house = feature({ street: "MG Road", housenumber: "12", city: "Kochi" });
    expect(parsePlaces({ features: [house, house] })).toMatchObject([{ name: "12 MG Road", detail: "Kochi" }]);
  });
  it("leaves out what it cannot use", () => {
    expect(parsePlaces({ features: [feature({}), feature({ name: "A" }, null), feature({ name: "B" }, [200, 9]), null] })).toEqual([]);
    expect(parsePlaces(null)).toEqual([]);
    expect(parsePlaces({ features: "x" })).toEqual([]);
  });
});

describe("routes", () => {
  const answer = (more: object = {}) => ({ code: "Ok", routes: [{ distance: 3622.4, duration: 488.5, geometry: { coordinates: [[76.28, 9.98], [76.3, 9.99]] } }], waypoints: [{ distance: 12 }, { distance: 40 }], ...more });
  it("reads distance, time and line", () => {
    expect(parseRoute(answer())).toEqual({ distanceM: 3622, durationS: 489, line: [[76.28, 9.98], [76.3, 9.99]] });
  });
  it("refuses a route that starts at a road far from the place asked for", () => {
    expect(parseRoute(answer({ waypoints: [{ distance: 180_000 }, { distance: 4 }] }))).toBeNull();
  });
  it("has no route for a refusal or a broken answer", () => {
    for (const body of [{ code: "NoRoute" }, null, {}, answer({ routes: [] }), answer({ routes: [{ distance: 1, duration: 1 }] })]) expect(parseRoute(body)).toBeNull();
  });
  it("writes distances and times for people", () => {
    expect([4, 344, 996, 3622, 12_400].map(formatDistance)).toEqual(["0 m", "340 m", "1.0 km", "3.6 km", "12 km"]);
    expect([20, 489, 3600, 5400].map(formatDuration)).toEqual(["1 min", "8 min", "1 h", "1 h 30 min"]);
  });
});

describe("coordinates sent to the server", () => {
  it("reads two points and a way of travelling", () => {
    expect(routeSchema.parse({ from: "9.98,76.28", to: "-9.5,-76.3" })).toEqual({ from: { lat: 9.98, lng: 76.28 }, to: { lat: -9.5, lng: -76.3 }, mode: "car" });
  });
  it("refuses places that are not on Earth, and text", () => {
    for (const from of ["91,76", "9.98,181", "9.98", "a,b", "9.98,76.28;1,1", ""]) expect(routeSchema.safeParse({ from, to: "9.98,76.28" }).success, from).toBe(false);
    expect(routeSchema.safeParse({ from: "9,76", to: "9,77", mode: "plane" }).success).toBe(false);
  });
  it("tidies the search text and needs two characters of it", () => {
    expect(placeSearchSchema.parse({ q: "  MG   Road\0 ", lat: "9.98", lng: "76.28" })).toEqual({ q: "MG Road", lat: 9.98, lng: 76.28 });
    expect(placeSearchSchema.safeParse({ q: " a ", lat: "9.98", lng: "76.28" }).success).toBe(false);
    expect(placeSearchSchema.safeParse({ q: "Kaloor", lat: "x", lng: "76.28" }).success).toBe(false);
  });
  it("moves a report only with both coordinates, and only onto Earth", () => {
    expect(reportPatchSchema.safeParse({ latitude: 9.98, longitude: 76.28 }).success).toBe(true);
    expect(reportPatchSchema.safeParse({ latitude: 9.98 }).success).toBe(false);
    expect(reportPatchSchema.safeParse({ latitude: 99, longitude: 76.28 }).success).toBe(false);
  });
  it("takes a ward's centre whole or not at all", () => {
    const ward = { wardName: "Kaloor", wardCode: "W1" };
    for (const centre of [{}, { centerLat: null, centerLng: null }, { centerLat: 9.98, centerLng: 76.28 }]) {
      expect(wardSchema.safeParse({ ...ward, ...centre }).success).toBe(true);
      expect(wardPatchSchema.safeParse(centre).success).toBe(true);
    }
    for (const centre of [{ centerLat: 9.98 }, { centerLat: null, centerLng: 76.28 }]) {
      expect(wardSchema.safeParse({ ...ward, ...centre }).success).toBe(false);
      expect(wardPatchSchema.safeParse(centre).success).toBe(false);
    }
  });
});

describe("the green map", () => {
  const paintOf = (id: string, paint: object) => (inGreen({ version: 8, sources: {}, layers: [{ id, type: "line", source: "s", paint }] } as unknown as StyleSpecification).layers[0] as { paint: Record<string, unknown> }).paint;
  it("gives roads, water and names their own colours and keeps the rest of the layer", () => {
    expect(paintOf("road_motorway", { "line-color": "#fc8", "line-width": 3 })).toEqual({ "line-color": "#d3ea7c", "line-width": 3 });
    expect(paintOf("road_motorway_casing", { "line-color": "#e9ac77" })).toEqual({ "line-color": "#69a873" });
    expect(paintOf("road_service_track", { "line-color": "#fff" })).toEqual({ "line-color": "#fbfff8" });
    expect(paintOf("water", { "fill-color": "blue" })).toEqual({ "fill-color": "#6dbfae" });
    expect(paintOf("water_name_point_label", { "text-color": "blue", "text-halo-color": "#fff" })["text-color"]).toBe("#173b26");
  });
  it("leaves a layer it does not know as it is", () => {
    expect(paintOf("something_new", { "line-color": "red" })).toEqual({ "line-color": "red" });
  });
});
