"use client";

import { ArrowRight, Route as RouteIcon, X } from "lucide-react";
import Link from "next/link";
import { Popup, type GeoJSONSource, type MapLayerMouseEvent } from "maplibre-gl";
import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { LinkSpinner } from "@/components/button";
import { StatusChip } from "@/components/ui";
import type { Place } from "@/lib/geo/places";
import { Directions, type Spot } from "./directions";
import { fitTo, goTo } from "./fit";
import { circle } from "./location-maps";
import { MapFrame, useMap } from "./map-frame";
import { Pin } from "./pin";
import { PlaceSearch } from "./place-search";
import { KOCHI } from "./styles";

/** A report on the map. `clustered` is false for one that a hotspot run left out; `href` is missing on the report's own page. */
export type MapPoint = { id: number; lat: number; lng: number; ref: string; status: string; category: string | null; address?: string | null; href?: string; clustered?: boolean };
export type MapCluster = { id: number; lat: number; lng: number; radiusM: number; count: number; dominant: string; label: string };

/** Reports from the database as markers, with search, details and directions (FR-18, AI-11). */
export function ReportsMap({ points, clusters = [], height = "h-[560px]", label = "Map of reports", openId }: {
  points: MapPoint[]; clusters?: MapCluster[]; height?: string; label?: string; /** The report whose details are open at first. */ openId?: number;
}) {
  const [picked, setPicked] = useState<number | null>(openId ?? null);
  const [place, setPlace] = useState<Place | null>(null);
  const [way, setWay] = useState<Spot | null>(null);
  const [travelling, setTravelling] = useState(false);
  const [fits, setFits] = useState(0);
  const report = points.find((p) => p.id === picked); // gone when the filters or a live update removed it
  const name = report ? report.ref : place?.name;
  const at = travelling ? way : report ?? place;

  function show(id: number | null) {
    setPicked(id);
    setPlace(null);
    setTravelling(false);
  }
  return (
    <MapFrame label={label} height={height} center={points[0] ?? KOCHI} zoom={points.length === 1 ? 16 : 12} scrollsPage onFit={points.length ? () => setFits((n) => n + 1) : undefined}>
      <Reports points={points} clusters={clusters} fits={fits} onOpen={show} panel={!!at || travelling} />
      {!travelling && <Search onPick={(p) => { setPicked(null); setPlace(p); }} onClear={() => setPlace(null)} />}
      {at && <Pin key={`${at.lat},${at.lng}`} lat={at.lat} lng={at.lng} title={(travelling ? way?.name : name) ?? "Chosen place"} />}
      {travelling ? (
        <Directions key={`${picked}-${place?.id}`} to={way!} onTo={setWay} onClose={() => setTravelling(false)} />
      ) : (report || place) && (
        <Details
          title={name!}
          mono={!!report}
          chip={report && <StatusChip status={report.status} />}
          onClose={() => show(null)}
          actions={
            <>
              {report?.href && <Link href={report.href} className="btn-secondary btn-sm"><LinkSpinner />Open report<ArrowRight aria-hidden size={14} strokeWidth={2} /></Link>}
              <button type="button" className="btn-primary btn-sm" onClick={() => { const spot = report ?? place!; setWay({ lat: spot.lat, lng: spot.lng, name: name! }); setTravelling(true); }}><RouteIcon aria-hidden size={14} strokeWidth={2} />Directions</button>
            </>
          }
        >
          {report ? (
            <>
              <p className="font-medium">{report.category ?? "Not sure"}</p>
              {report.address && <p className="text-muted">{report.address}</p>}
              {report.clustered === false && <p className="text-xs text-muted">Not in any cluster</p>}
            </>
          ) : <p className="text-muted">{place!.detail}</p>}
        </Details>
      )}
    </MapFrame>
  );
}

function Search({ onPick, onClear }: { onPick: (p: Place) => void; onClear: () => void }) {
  const { map } = useMap();
  return <PlaceSearch label="Search a place on the map" onPick={(p) => { onPick(p); if (map) goTo(map, p, true); }} onClear={onClear} />;
}

/** Card with what is known about the chosen marker: beside the map's edge on a wide map, a sheet from below on a narrow one. */
function Details({ title, mono, chip, actions, onClose, children }: { title: string; mono: boolean; chip?: ReactNode; actions: ReactNode; onClose: () => void; children: ReactNode }) {
  return (
    <section key={title} aria-label={title} className="map-glass map-panel text-sm" onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); onClose(); } }}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className={mono ? "font-mono text-[15px] font-semibold" : "font-display text-[17px] font-semibold"}>{title}</h3>
          {chip}
        </div>
        <button type="button" className="map-round" aria-label="Close details" onClick={onClose}><X aria-hidden size={18} strokeWidth={2} /></button>
      </div>
      <div className="mt-1 space-y-0.5">{children}</div>
      <div className="mt-3 flex flex-wrap gap-2">{actions}</div>
    </section>
  );
}

function Reports({ points, clusters, fits, onOpen, panel }: { points: MapPoint[]; clusters: MapCluster[]; fits: number; onOpen: (id: number | null) => void; panel: boolean }) {
  const { map, round } = useMap();
  // The page sends new lists with every live update; only a real change should touch the map.
  const data = JSON.stringify([points, clusters]);
  const spots = JSON.stringify(points.map((p) => [p.lng, p.lat]));

  useEffect(() => {
    if (!map) return;
    const [reports, areas] = JSON.parse(data) as [MapPoint[], MapCluster[]];
    const dots: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: reports.map((p) => ({ type: "Feature", id: p.id, properties: { id: p.id, text: `${p.ref} · ${p.category ?? "Not sure"}`, loose: p.clustered === false }, geometry: { type: "Point", coordinates: [p.lng, p.lat] } })),
    };
    const zones: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: areas.map((c) => ({ ...circle(c, Math.max(60, c.radiusM + 40)), properties: { text: `${c.label}: ${c.count} reports, mostly ${c.dominant}` } })),
    };
    if (!map.getSource("reports")) {
      map.addSource("hotspots", { type: "geojson", data: zones });
      map.addSource("reports", { type: "geojson", data: dots });
      map.addLayer({ id: "hotspots", type: "fill", source: "hotspots", paint: { "fill-color": "#f97316", "fill-opacity": 0.18 } });
      map.addLayer({ id: "hotspots-edge", type: "line", source: "hotspots", paint: { "line-color": "#c2410c", "line-width": 2, "line-dasharray": [3, 2] } });
      map.addLayer({
        id: "spots", type: "circle", source: "reports",
        paint: {
          "circle-color": ["case", ["get", "loose"], "#5f7d70", "#087a50"],
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2,
          "circle-radius": 0,
          "circle-radius-transition": { duration: 450, delay: 0 },
        },
      });
      // Markers grow from nothing: the first size has to be drawn once before the change is seen.
      const size = ["interpolate", ["linear"], ["zoom"], 9, 4, 13, 7, 17, 11] as unknown as number;
      requestAnimationFrame(() => map.style && map.getLayer("spots") && map.setPaintProperty("spots", "circle-radius", size));
    } else {
      map.getSource<GeoJSONSource>("hotspots")!.setData(zones);
      map.getSource<GeoJSONSource>("reports")!.setData(dots);
    }
  }, [map, round, data]);

  const open = useEffectEvent(onOpen);
  useEffect(() => {
    if (!map) return;
    const tip = new Popup({ closeButton: false, closeOnClick: false, className: "map-tip", offset: 12, maxWidth: "260px" });
    const hover = matchMedia("(hover: hover)").matches;
    const over = (e: MapLayerMouseEvent) => {
      if (!hover) return;
      const text = String(e.features?.[0]?.properties.text ?? "");
      const onDot = map.queryRenderedFeatures(e.point, { layers: ["spots"] }).length > 0;
      map.getCanvas().style.cursor = onDot ? "pointer" : "";
      if (text) tip.setLngLat(e.lngLat).setText(text).addTo(map);
    };
    const out = () => {
      map.getCanvas().style.cursor = "";
      tip.remove();
    };
    const tap = (e: MapLayerMouseEvent) => {
      // A finger is wider than a dot, so anything close by counts; the nearest is on top.
      const r = 10;
      const layers = ["spots", "hotspots"].filter((id) => map.getLayer(id));
      const found = map.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers });
      const dot = found.filter((f) => f.layer.id === "spots").map((f) => {
        const at = map.project((f.geometry as GeoJSON.Point).coordinates as [number, number]);
        return { id: Number(f.properties.id), far: Math.hypot(at.x - e.point.x, at.y - e.point.y) };
      }).sort((a, b) => a.far - b.far)[0];
      out();
      if (dot) open(dot.id);
      else if (found.length && !hover) tip.setLngLat(e.lngLat).setText(String(found[0].properties.text)).addTo(map);
    };
    map.on("mousemove", "hotspots", over);
    map.on("mousemove", "spots", over);
    map.on("mouseleave", "hotspots", out);
    map.on("mouseleave", "spots", out);
    map.on("click", tap as never);
    return () => {
      tip.remove();
      map.off("mousemove", "hotspots", over);
      map.off("mousemove", "spots", over);
      map.off("mouseleave", "hotspots", out);
      map.off("mouseleave", "spots", out);
      map.off("click", tap as never);
    };
  }, [map]);

  const fit = useEffectEvent(() => map && fitTo(map, JSON.parse(spots), panel));
  useEffect(() => void fit(), [map, spots, fits]);
  return null;
}
