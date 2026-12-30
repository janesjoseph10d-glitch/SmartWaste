"use client";

import { ArrowUpDown, Bike, Car, Footprints, Route as RouteIcon, X, type LucideIcon } from "lucide-react";
import type { GeoJSONSource } from "maplibre-gl";
import { useEffect, useEffectEvent, useState } from "react";
import { Spinner } from "@/components/button";
import { api } from "@/lib/client/api";
import { formatDistance, formatDuration, type Route, type TravelMode } from "@/lib/geo/routes";
import { fitTo } from "./fit";
import { useMap } from "./map-frame";
import { PlaceSearch } from "./place-search";

export type Spot = { lat: number; lng: number; name: string };
const MODES: { id: TravelMode; label: string; icon: LucideIcon }[] = [
  { id: "car", label: "Car", icon: Car },
  { id: "bike", label: "Bicycle", icon: Bike },
  { id: "foot", label: "Walk", icon: Footprints },
];
const MINE = "My location";

/** Way from one place to another: starts from the device's position when that can be read. */
export function Directions({ to: target, onTo, onClose }: { to: Spot; onTo: (to: Spot | null) => void; onClose: () => void }) {
  const { map, locate } = useMap();
  const [from, setFrom] = useState<Spot | null>(null);
  const [to, setTo] = useState<Spot | null>(target);
  const [mode, setMode] = useState<TravelMode>("car");
  const [locating, setLocating] = useState(true);
  const [tries, setTries] = useState(0);
  const [answer, setAnswer] = useState<{ key: string; route: Route | null; error?: string } | null>(null);
  const key = from && to ? `${from.lat},${from.lng}|${to.lat},${to.lng}|${mode}|${tries}` : null;
  const done = answer && answer.key === key ? answer : null;

  async function startHere() {
    setLocating(true);
    const at = await locate();
    setLocating(false);
    if (at) setFrom({ ...at, name: MINE });
  }
  const begin = useEffectEvent(startHere);
  useEffect(() => {
    const timer = setTimeout(() => void begin(), 0);
    return () => clearTimeout(timer);
  }, []);

  const ask = useEffectEvent(async (stop: AbortSignal) => {
    if (!from || !to || !key) return;
    const at = (s: Spot) => `${s.lat.toFixed(6)},${s.lng.toFixed(6)}`;
    try {
      const { route } = await api<{ route: Route | null }>(`/api/v1/geo/route?${new URLSearchParams({ from: at(from), to: at(to), mode })}`, { signal: stop });
      if (stop.aborted) return;
      setAnswer({ key, route });
      if (map && route) fitTo(map, [...route.line, [from.lng, from.lat], [to.lng, to.lat]], true);
    } catch (e) {
      if (!stop.aborted) setAnswer({ key, route: null, error: (e as Error).message });
    }
  });
  useEffect(() => {
    if (!key) return;
    const stop = new AbortController();
    // A short wait, so that flicking through the ways of travelling asks only once.
    const timer = setTimeout(() => void ask(stop.signal), 200);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [key]);

  function changeTo(spot: Spot | null) {
    setTo(spot);
    onTo(spot);
  }
  const place = (p: Spot) => ({ lat: p.lat, lng: p.lng, name: p.name });
  return (
    <section aria-label="Directions" className="map-glass map-panel">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-[17px] font-semibold">Directions</h3>
        <button type="button" className="map-round" aria-label="Close directions" onClick={onClose}><X aria-hidden size={18} strokeWidth={2} /></button>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <div className="min-w-0 flex-1 space-y-2">
          <PlaceSearch key={`from-${from?.name}-${from?.lat}`} className="is-inline" label="From" placeholder={locating ? "Finding your location…" : "Choose a start"} initial={from?.name} onPick={(p) => setFrom(place(p))} onClear={() => setFrom(null)} onMine={startHere} />
          <PlaceSearch key={`to-${to?.name}-${to?.lat}`} className="is-inline" label="To" placeholder="Choose a destination" initial={to?.name} onPick={(p) => changeTo(place(p))} onClear={() => changeTo(null)} />
        </div>
        <button type="button" className="map-round" aria-label="Swap start and destination" disabled={!from || !to} onClick={() => { setFrom(to); changeTo(from); }}><ArrowUpDown aria-hidden size={18} strokeWidth={2} /></button>
      </div>
      <div role="group" aria-label="Way of travelling" className="map-modes">
        {MODES.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" aria-pressed={id === mode} onClick={() => setMode(id)}><Icon aria-hidden size={18} strokeWidth={2} />{label}</button>
        ))}
      </div>
      <div className="mt-3 min-h-[44px] text-sm" role="status">
        {!key ? (
          <p className="text-muted">{locating ? "Finding your location…" : "Choose a start and a destination."}</p>
        ) : !done ? (
          <p className="flex items-center gap-2 text-muted"><Spinner size={16} />Finding the way…</p>
        ) : done.route ? (
          <p className="flex items-baseline gap-2"><RouteIcon aria-hidden size={18} strokeWidth={2} className="self-center text-brand" /><strong className="font-display text-[22px] leading-none">{formatDuration(done.route.durationS)}</strong><span className="text-secondary">{formatDistance(done.route.distanceM)}</span></p>
        ) : done.error ? (
          <p>{done.error} <button type="button" className="font-semibold text-brand underline" onClick={() => setTries((n) => n + 1)}>Try again</button></p>
        ) : (
          <p>No way found between these places. Try another start or way of travelling.</p>
        )}
        {done?.route && <p className="mt-2 text-xs text-muted">Estimated without live traffic.</p>}
      </div>
      <RouteLine route={done?.route ?? null} dashed={mode === "foot"} />
    </section>
  );
}

function RouteLine({ route, dashed }: { route: Route | null; dashed: boolean }) {
  const { map, round } = useMap();
  useEffect(() => {
    if (!map) return;
    if (!map.getSource("route")) {
      map.addSource("route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      const layout = { "line-cap": "round", "line-join": "round" } as const;
      const before = map.getLayer("spots") ? "spots" : undefined; // markers stay on top
      map.addLayer({ id: "route-edge", type: "line", source: "route", layout, paint: { "line-color": "#ffffff", "line-width": 9, "line-opacity": 0.95 } }, before);
      map.addLayer({ id: "route", type: "line", source: "route", layout, paint: { "line-color": "#0b8f5a", "line-width": 5.5 } }, before);
    }
    map.getSource<GeoJSONSource>("route")!.setData(route ? { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: route.line } } : { type: "FeatureCollection", features: [] });
    map.setPaintProperty("route", "line-dasharray", dashed ? [0.4, 1.7] : undefined);
  }, [map, round, route, dashed]);
  useEffect(() => () => {
    if (!map?.style || !map.getSource("route")) return;
    map.removeLayer("route");
    map.removeLayer("route-edge");
    map.removeSource("route");
  }, [map]);
  return null;
}
