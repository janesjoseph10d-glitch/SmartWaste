import type { StyleSpecification } from "maplibre-gl";

const STREETS = process.env.NEXT_PUBLIC_MAP_STYLE_URL || "https://tiles.openfreemap.org/styles/liberty";

/** Map styles of OpenFreeMap: free, without a key or a limit. The first is the one people start with: Streets in the site's greens. */
export const MAP_STYLES = [
  { id: "green", label: "Green", url: STREETS },
  { id: "liberty", label: "Streets", url: STREETS },
  { id: "positron", label: "Light", url: "https://tiles.openfreemap.org/styles/positron" },
  { id: "dark", label: "Dark", url: "https://tiles.openfreemap.org/styles/dark" },
] as const;
export type MapStyleId = (typeof MAP_STYLES)[number]["id"];

export const KOCHI = { lat: 9.9816, lng: 76.2999 };

/** Colours of the green map by layer name. The first rule that fits a layer counts. */
const GREENS: [RegExp, string][] = [
  [/^background$/, "#d2ebcd"],
  [/^landuse_residential$/, "#c3e3bf"],
  [/wood/, "#8fca90"],
  [/^park$|grass|cemetery/, "#a2d69d"],
  [/^park_outline$/, "#86c386"],
  [/^landuse_(pitch|track)$/, "#b3dc9f"],
  [/^landuse_/, "#d6eabb"], // schools and hospitals
  [/sand/, "#e3efc0"],
  [/label|highway-name|^poi_|^airport$/, "#173b26"],
  [/^water/, "#6dbfae"],
  [/^aeroway/, "#bcd9bb"],
  [/^building/, "#a9d2a9"],
  [/^boundary/, "#5f8f6b"],
  [/rail/, "#83ab8b"],
  [/(motorway|trunk|primary|secondary|link).*casing/, "#69a873"],
  [/casing/, "#9cc9a0"],
  [/motorway/, "#d3ea7c"],
  [/trunk|primary|secondary|link/, "#eef7b6"],
  [/^(road|bridge|tunnel)_/, "#fbfff8"],
];

/** The street map in greens. Its icons keep their colours: they tell what a place is. */
export function inGreen(style: StyleSpecification): StyleSpecification {
  const layers = style.layers.map((layer) => {
    const colour = GREENS.find(([name]) => name.test(layer.id))?.[1];
    if (!colour || !layer.paint) return layer;
    const paint: Record<string, unknown> = { ...layer.paint };
    for (const key of ["background-color", "fill-color", "line-color", "fill-extrusion-color", "text-color"]) if (key in paint) paint[key] = colour;
    if ("fill-outline-color" in paint) paint["fill-outline-color"] = "#86bb8a";
    if ("text-halo-color" in paint) paint["text-halo-color"] = "rgba(238, 249, 234, 0.9)";
    return { ...layer, paint } as typeof layer;
  });
  return { ...style, layers };
}

// A new name since green became the first style, so that everyone starts with it once.
const KEY = "sww-map-colours";
export function savedStyle(): MapStyleId {
  try {
    const id = localStorage.getItem(KEY);
    return MAP_STYLES.find((s) => s.id === id)?.id ?? "green";
  } catch {
    return "green"; // storage is switched off
  }
}
export function saveStyle(id: MapStyleId) {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    /* not remembered, that is all */
  }
}
export const styleUrl = (id: MapStyleId) => MAP_STYLES.find((s) => s.id === id)!.url;
/** What to do with a style after it has been fetched. */
export const styleChange = (id: MapStyleId) => (_: StyleSpecification | undefined, next: StyleSpecification) => (id === "green" ? inGreen(next) : next);
