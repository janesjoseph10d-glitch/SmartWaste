"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { AttributionControl, Map as MapLibreMap, Marker, ScaleControl, setWorkerUrl, type MapMouseEvent } from "maplibre-gl";
import { Layers, LocateFixed, MapPinned, Maximize, Minimize, Minus, Plus, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from "react";
import { Spinner } from "@/components/button";
import { currentPosition, type Position } from "@/lib/client/position";
import { osmPlaceLink } from "@/lib/geo/osm-links";
import { MAP_STYLES, savedStyle, saveStyle, styleChange, styleUrl, type MapStyleId } from "./styles";

setWorkerUrl("/maplibre/maplibre-gl-worker.mjs"); // put there by scripts/copy-map-worker.mjs

const ATTRIBUTION =
  '<a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">Fix the map</a> · Search <a href="https://photon.komoot.io" target="_blank" rel="noreferrer">Photon</a> · Routes <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noreferrer">OSRM, FOSSGIS</a>';

type Frame = {
  /** Null until the first style has been drawn. */
  map: MapLibreMap | null;
  /** Goes up each time a style has loaded: layers of our own are gone then and have to be added again. */
  round: number;
  /** Finds the device, marks it on the map and returns it. Null if that failed; the map says why. */
  locate: () => Promise<Position | null>;
};
const FrameContext = createContext<Frame | null>(null);
export const useMap = () => useContext(FrameContext)!;

let webgl: boolean | null = null;
function canDraw() {
  webgl ??= !!document.createElement("canvas").getContext("webgl2");
  return webgl;
}

/**
 * The map itself with everything that belongs to every map: styles, zoom, own position, full screen, and what to show
 * while it loads or when it cannot. What is on it comes as `children`, which reach the map with useMap().
 */
export function MapFrame({ label, height, center, zoom, scrollsPage = false, onClick, onFit, children }: {
  label: string;
  height: string;
  center: { lat: number; lng: number };
  zoom: number;
  /** The page scrolls when a finger or the wheel moves over the map; two fingers or Ctrl move the map. Not in full screen. */
  scrollsPage?: boolean;
  onClick?: (at: { lat: number; lng: number }, e: MapMouseEvent) => void;
  /** Shows a button that brings everything back into view. */
  onFit?: () => void;
  children?: ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const live = useRef<MapLibreMap | null>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [round, setRound] = useState(0);
  const [supported] = useState(canDraw);
  const [style, setStyle] = useState<MapStyleId>(savedStyle);
  const [styleLoading, setStyleLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [tilesMissing, setTilesMissing] = useState(false);
  const [menu, setMenu] = useState(false);
  const [full, setFull] = useState(false);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const clicked = useEffectEvent((e: MapMouseEvent) => onClick?.({ lat: e.lngLat.lat, lng: e.lngLat.wrap().lng }, e));
  const first = useEffectEvent(() => ({ center, zoom, style, scrollsPage }));

  useEffect(() => {
    if (!supported || !box.current) return;
    const start = first();
    const m = new MapLibreMap({
      container: box.current,
      style: styleUrl(start.style),
      transformStyle: styleChange(start.style),
      center: start.center,
      zoom: start.zoom,
      maxZoom: 19,
      cooperativeGestures: start.scrollsPage,
      attributionControl: false,
      pitchWithRotate: false,
      locale: { "Map.Title": label },
    });
    live.current = m;
    m.addControl(new AttributionControl({ compact: true, customAttribution: ATTRIBUTION }), "bottom-right");
    m.addControl(new ScaleControl({ maxWidth: 90 }), "bottom-left");
    // The credits show at first and then fold up into their button, as OpenStreetMap allows: on a phone they cover the map.
    const fold = setTimeout(() => m.getContainer().querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show"), 5000);
    let drawn = false;
    m.on("style.load", () => {
      drawn = true;
      setMap(m);
      setRound((n) => n + 1);
      setStyleLoading(false);
      setFailed(false);
    });
    m.on("error", (e) => {
      // Before the first style nothing can be drawn at all; after it, a piece of the map is missing.
      console.warn("[map]", e.error?.message ?? e);
      if (drawn) setTilesMissing(true);
      else setFailed(true);
      setStyleLoading(false);
    });
    m.on("sourcedata", (e) => {
      if (e.tile && e.isSourceLoaded) setTilesMissing(false);
    });
    m.on("click", (e) => clicked(e));
    return () => {
      clearTimeout(fold);
      live.current = null;
      setMap(null);
      m.remove();
    };
  }, [supported, label]);

  function choose(id: MapStyleId) {
    setMenu(false);
    if (id === style && !failed) return;
    setStyle(id);
    saveStyle(id);
    setStyleLoading(true);
    setFailed(false);
    live.current?.setStyle(styleUrl(id), { diff: false, transformStyle: styleChange(id) });
  }

  /* ---- own position ---- */
  const me = useRef<Marker | null>(null);
  useEffect(() => () => { me.current?.remove(); me.current = null; }, [map]);
  const locate = useCallback(async () => {
    setLocating(true);
    setNotice(null);
    try {
      const at = await currentPosition();
      if (live.current) {
        if (!me.current) {
          const dot = document.createElement("div");
          dot.className = "map-me";
          dot.title = "You are here";
          me.current = new Marker({ element: dot });
        }
        me.current.setLngLat(at).addTo(live.current);
      }
      return at;
    } catch (e) {
      setNotice((e as Error).message);
      return null;
    } finally {
      setLocating(false);
    }
  }, []);
  async function goToMe() {
    const at = await locate();
    if (at) live.current?.flyTo({ center: at, zoom: at.accuracy > 500 ? 14 : 16 });
  }

  /* ---- full screen ---- */
  useEffect(() => {
    const changed = () => setFull(document.fullscreenElement === frame.current);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  useEffect(() => {
    if (!map || !scrollsPage) return;
    if (full) map.cooperativeGestures.disable();
    else map.cooperativeGestures.enable();
  }, [map, full, scrollsPage]);
  const fillWindow = useCallback((on: boolean) => {
    // iPhones have no full screen for parts of a page. The top layer fills the window instead, over cards and bars.
    const el = frame.current!;
    if (on) {
      el.popover = "manual";
      el.showPopover();
    } else {
      el.hidePopover();
      el.popover = null;
    }
    setFull(on);
  }, []);
  useEffect(() => {
    if (!full || document.fullscreenElement) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && fillWindow(false);
    document.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [full, fillWindow]);
  function toggleFull() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (full) fillWindow(false);
    else if (document.fullscreenEnabled) frame.current!.requestFullscreen().catch(() => fillWindow(true));
    else fillWindow(true);
  }

  const context = useMemo(() => ({ map, round, locate }), [map, round, locate]);
  if (!supported) {
    return (
      <div className={`flex flex-col items-center justify-center gap-2 rounded-[var(--radius-tile)] border border-border bg-raised p-6 text-center text-sm ${height}`} role="status">
        <p className="font-semibold">This browser cannot draw the map</p>
        <p className="max-w-sm text-muted">Turn on graphics acceleration in its settings, or open the place on OpenStreetMap. Everything else on this page works.</p>
        <a className="btn-secondary btn-sm mt-2" href={osmPlaceLink(center)} target="_blank" rel="noreferrer">Open OpenStreetMap</a>
      </div>
    );
  }
  return (
    <FrameContext value={context}>
      <div ref={frame} className={`map-frame ${full ? "is-full" : height}`} data-style={style}>
        <div ref={box} />
        {(styleLoading || (!map && !failed)) && (
          <div className="map-loading" role="status"><span className="map-glass flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium"><Spinner size={16} />Loading map…</span></div>
        )}
        {failed && (
          <div className="map-loading" role="alert">
            <div className="map-glass max-w-xs rounded-2xl p-4 text-center text-sm">
              <p className="font-semibold">The map could not be loaded</p>
              <p className="mt-1 text-muted">Check your connection. Locations are still saved without it.</p>
              <button type="button" className="btn-primary btn-sm mt-3" onClick={() => choose(style)}>Try again</button>
            </div>
          </div>
        )}
        <div className="map-tools">
          <div className="map-glass map-stack">
            <button type="button" aria-label="Zoom in" onClick={() => live.current?.zoomIn()}><Plus aria-hidden size={18} strokeWidth={2} /></button>
            <button type="button" aria-label="Zoom out" onClick={() => live.current?.zoomOut()}><Minus aria-hidden size={18} strokeWidth={2} /></button>
          </div>
          <div className="map-glass map-stack">
            <button type="button" aria-label="Show my location" aria-busy={locating || undefined} disabled={locating} onClick={goToMe}>{locating ? <Spinner size={18} /> : <LocateFixed aria-hidden size={18} strokeWidth={2} />}</button>
            {onFit && <button type="button" aria-label="Show all locations" onClick={onFit}><MapPinned aria-hidden size={18} strokeWidth={2} /></button>}
          </div>
          <div className="relative">
            <div className="map-glass map-stack">
              <button type="button" aria-label="Map style" aria-expanded={menu} onClick={() => setMenu((o) => !o)}><Layers aria-hidden size={18} strokeWidth={2} /></button>
              <button type="button" aria-label={full ? "Leave full screen" : "Full screen"} onClick={toggleFull}>{full ? <Minimize aria-hidden size={18} strokeWidth={2} /> : <Maximize aria-hidden size={18} strokeWidth={2} />}</button>
            </div>
            {menu && (
              <div role="group" aria-label="Map style" className="map-glass map-menu" onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); setMenu(false); } }}>
                {MAP_STYLES.map((s) => (
                  <button key={s.id} type="button" aria-pressed={s.id === style} onClick={() => choose(s.id)}><span aria-hidden className={`map-swatch map-swatch-${s.id}`} />{s.label}</button>
                ))}
              </div>
            )}
          </div>
        </div>
        {map && children}
        {(notice || tilesMissing) && (
          <div role="status" className="map-glass map-notice">
            <span>{notice ?? "Parts of the map could not be loaded. Locations are still right."}</span>
            <button type="button" aria-label="Close message" onClick={() => { setNotice(null); setTilesMissing(false); }}><X aria-hidden size={16} strokeWidth={2} /></button>
          </div>
        )}
      </div>
    </FrameContext>
  );
}
