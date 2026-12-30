"use client";

import dynamic from "next/dynamic";

// MapLibre is large and draws with WebGL, so it is fetched only by pages with a map, and only in the browser.
const loading = () => (
  <div className="flex h-72 items-center justify-center rounded-[var(--radius-tile)] border border-border bg-raised text-sm text-muted" role="status">
    Loading map…
  </div>
);

export const LocationPickerMap = dynamic(() => import("./location-maps").then((m) => m.LocationPickerMap), { ssr: false, loading });
export const SingleLocationMap = dynamic(() => import("./location-maps").then((m) => m.SingleLocationMap), { ssr: false, loading });
export const ReportsMap = dynamic(() => import("./reports-map").then((m) => m.ReportsMap), { ssr: false, loading });
export type { MapPoint, MapCluster } from "./reports-map";
