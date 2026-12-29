import { describe, expect, it } from "vitest";
import { osmDirectionsLink, osmPlaceLink } from "@/lib/geo/osm-links";

const site = { lat: 9.9816, lng: 76.2999 };

describe("OpenStreetMap links", () => {
  it("marks the place and centres the map on it", () => {
    expect(osmPlaceLink(site)).toBe("https://www.openstreetmap.org/?mlat=9.981600&mlon=76.299900#map=18/9.981600/76.299900");
  });
  it("puts the start before the destination", () => {
    const url = new URL(osmDirectionsLink(site, { lat: 10.0261, lng: 76.3125 }));
    expect(url.searchParams.get("route")).toBe("10.026100,76.312500;9.981600,76.299900");
  });
  it("leaves the start empty when the position is unknown", () => {
    expect(new URL(osmDirectionsLink(site)).searchParams.get("route")).toBe(";9.981600,76.299900");
  });
  it("never writes tiny numbers with an exponent", () => {
    expect(osmDirectionsLink({ lat: 0.0000001, lng: 0 })).not.toMatch(/e-/);
  });
});
