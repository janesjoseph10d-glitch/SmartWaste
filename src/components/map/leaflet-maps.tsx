"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo, useState } from "react";
import { Circle, CircleMarker, MapContainer, Marker, Popup, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";

// OpenStreetMap tiles. Provider is configurable through NEXT_PUBLIC_MAP_TILE_URL.
const TILE_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL ?? "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
export const KOCHI_CENTER: [number, number] = [9.9816, 76.2999];

// The pin is a 22 px square turned 45° about its centre, so its tip is 11 + 11·√2 px below the top.
const pinIcon = L.divIcon({ className: "", html: '<div class="sww-pin"></div>', iconSize: [22, 22], iconAnchor: [11, 26.56] });

/** Reports trouble when a tile fails and clears it as soon as one loads again. */
function Tiles({ onTrouble }: { onTrouble: (failed: boolean) => void }) {
  return <TileLayer url={TILE_URL} attribution={ATTRIBUTION} maxZoom={19} eventHandlers={{ tileerror: () => onTrouble(true), tileload: () => onTrouble(false) }} />;
}

function TileWarning({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div role="status" className="on-light absolute inset-x-2 top-2 z-[500] rounded-md bg-warning-soft px-3 py-2 text-xs text-warning-ink shadow">
      Map tiles could not be loaded (offline or provider unavailable). Locations are still recorded and shown as coordinates.
    </div>
  );
}

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap();
  const key = points.map((p) => p.join(",")).join("|");
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 16);
    else if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [30, 30], maxZoom: 16 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}

/* ---------------- Location picker (report form, FR-05/FR-06) ---------------- */

function ClickToPlace({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

function Recenter({ value }: { value: { lat: number; lng: number } | null }) {
  const map = useMap();
  useEffect(() => {
    if (value) map.setView([value.lat, value.lng], Math.max(map.getZoom(), 16));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value?.lat, value?.lng]);
  return null;
}

export function LocationPickerMap({
  value,
  accuracy,
  onChange,
}: {
  value: { lat: number; lng: number } | null;
  accuracy?: number | null;
  onChange: (lat: number, lng: number) => void;
}) {
  const [tileErr, setTileErr] = useState(false);
  return (
    <div className="relative isolate h-72 overflow-hidden rounded-lg border border-border sm:h-80">
      <TileWarning show={tileErr} />
      <MapContainer center={value ? [value.lat, value.lng] : KOCHI_CENTER} zoom={value ? 16 : 13} className="h-full w-full" scrollWheelZoom>
        <Tiles onTrouble={setTileErr} />
        <ClickToPlace onPick={onChange} />
        <Recenter value={value} />
        {value && accuracy && accuracy < 2000 && (
          <Circle center={[value.lat, value.lng]} radius={accuracy} pathOptions={{ color: "#0ea5a4", weight: 1, fillOpacity: 0.08 }} />
        )}
        {value && (
          <Marker
            position={[value.lat, value.lng]}
            icon={pinIcon}
            draggable
            keyboard
            title="Report location — drag to adjust"
            eventHandlers={{
              dragend: (e) => {
                const p = (e.target as L.Marker).getLatLng();
                onChange(p.lat, p.lng);
              },
            }}
          />
        )}
      </MapContainer>
    </div>
  );
}

/* ---------------- Single location (report / task detail) ---------------- */

export function SingleLocationMap({ lat, lng, height = "h-64" }: { lat: number; lng: number; height?: string }) {
  const [tileErr, setTileErr] = useState(false);
  return (
    <div className={`relative isolate overflow-hidden rounded-lg border border-border ${height}`}>
      <TileWarning show={tileErr} />
      <MapContainer center={[lat, lng]} zoom={16} className="h-full w-full" scrollWheelZoom={false}>
        <Tiles onTrouble={setTileErr} />
        <Marker position={[lat, lng]} icon={pinIcon} title="Reported location" />
      </MapContainer>
    </div>
  );
}

/* ---------------- Reports + hotspot clusters (admin, FR-18, AI-11) ---------------- */

export type MapPoint = { id: number; lat: number; lng: number; ref: string; status: string; category: string | null; href: string; clustered?: boolean };
export type MapCluster = { id: number; lat: number; lng: number; radiusM: number; count: number; dominant: string; label: string };

export function ReportsMap({ points, clusters = [], height = "h-[520px]" }: { points: MapPoint[]; clusters?: MapCluster[]; height?: string }) {
  const [tileErr, setTileErr] = useState(false);
  const bounds = useMemo(() => points.map((p) => [p.lat, p.lng] as [number, number]), [points]);
  return (
    <div className={`relative isolate overflow-hidden rounded-lg border border-border ${height}`}>
      <TileWarning show={tileErr} />
      <MapContainer center={KOCHI_CENTER} zoom={13} className="h-full w-full" scrollWheelZoom>
        <Tiles onTrouble={setTileErr} />
        <FitBounds points={bounds} />
        {clusters.map((c) => (
          <Circle
            key={`c${c.id}`}
            center={[c.lat, c.lng]}
            radius={Math.max(60, c.radiusM + 40)}
            pathOptions={{ color: "#c2410c", weight: 2, dashArray: "6 4", fillColor: "#f97316", fillOpacity: 0.15 }}
          >
            <Tooltip direction="top" sticky>
              <strong>{c.label}</strong>
              <br />
              {c.count} reports · mostly {c.dominant}
            </Tooltip>
          </Circle>
        ))}
        {points.map((p) => (
          <CircleMarker
            key={p.id}
            center={[p.lat, p.lng]}
            radius={6}
            pathOptions={{
              color: "#ffffff",
              weight: 2,
              fillColor: p.clustered === false ? "#7fa593" : "#087a50",
              fillOpacity: 1,
            }}
          >
            <Popup>
              <div className="on-light text-sm">
                <a href={p.href} className="font-semibold text-brand underline">{p.ref}</a>
                <div>{p.category ?? "Not sure"} · {p.status.replace("_", " ").toLowerCase()}</div>
                {p.clustered === false && <div className="text-xs text-muted">Unclustered (noise)</div>}
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
