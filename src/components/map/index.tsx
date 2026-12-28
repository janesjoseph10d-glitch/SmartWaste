"use client";

import dynamic from "next/dynamic";

// Leaflet touches `window`, so maps are client-only.
const loading = () => (
  <div className="flex h-64 items-center justify-center rounded-lg border border-border bg-raised text-sm text-muted" role="status">
    Loading map…
  </div>
);

export const LocationPickerMap = dynamic(() => import("./leaflet-maps").then((m) => m.LocationPickerMap), { ssr: false, loading });
export const SingleLocationMap = dynamic(() => import("./leaflet-maps").then((m) => m.SingleLocationMap), { ssr: false, loading });
export const ReportsMap = dynamic(() => import("./leaflet-maps").then((m) => m.ReportsMap), { ssr: false, loading });
export type { MapPoint, MapCluster } from "./leaflet-maps";
