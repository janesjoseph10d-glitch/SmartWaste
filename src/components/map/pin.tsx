"use client";

import { Marker } from "maplibre-gl";
import { useEffect, useEffectEvent, useRef } from "react";
import { useMap } from "./map-frame";

/** The drop-shaped pin. It falls into place when it appears, and can be dragged when `onMove` is given. */
export function Pin({ lat, lng, title, onMove }: { lat: number; lng: number; title: string; onMove?: (lat: number, lng: number) => void }) {
  const { map } = useMap();
  const marker = useRef<Marker | null>(null);
  const moved = useEffectEvent((m: Marker) => {
    const at = m.getLngLat().wrap();
    onMove?.(at.lat, at.lng);
  });
  const start = useEffectEvent(() => ({ at: { lat, lng }, draggable: !!onMove }));

  useEffect(() => {
    if (!map) return;
    const el = document.createElement("div");
    el.className = "map-pin";
    el.append(Object.assign(document.createElement("div"), { className: "sww-pin" }));
    const { at, draggable } = start();
    const m = new Marker({ element: el, anchor: "bottom", draggable }).setLngLat(at).addTo(map);
    m.on("dragend", () => moved(m));
    marker.current = m;
    return () => {
      marker.current = null;
      m.remove();
    };
  }, [map]);
  useEffect(() => {
    marker.current?.setLngLat({ lat, lng });
    marker.current?.getElement().setAttribute("aria-label", title);
    marker.current?.getElement().setAttribute("title", title);
  }, [map, lat, lng, title]);
  return null;
}
