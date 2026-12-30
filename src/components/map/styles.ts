/** Map styles of OpenFreeMap: free, without a key or a limit. The first is the one people start with. */
export const MAP_STYLES = [
  { id: "liberty", label: "Streets", url: process.env.NEXT_PUBLIC_MAP_STYLE_URL || "https://tiles.openfreemap.org/styles/liberty" },
  { id: "positron", label: "Light", url: "https://tiles.openfreemap.org/styles/positron" },
  { id: "dark", label: "Dark", url: "https://tiles.openfreemap.org/styles/dark" },
] as const;
export type MapStyleId = (typeof MAP_STYLES)[number]["id"];

export const KOCHI = { lat: 9.9816, lng: 76.2999 };

const KEY = "sww-map-style";
export function savedStyle(): MapStyleId {
  try {
    const id = localStorage.getItem(KEY);
    return MAP_STYLES.find((s) => s.id === id)?.id ?? "liberty";
  } catch {
    return "liberty"; // storage is switched off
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
