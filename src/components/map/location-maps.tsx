"use client";

import { useEffect, useEffectEvent } from "react";
import { MapFrame, useMap } from "./map-frame";
import { Pin } from "./pin";
import { PlaceSearch } from "./place-search";
import { KOCHI } from "./styles";

type LatLng = { lat: number; lng: number };

/** A circle on the ground, for how exact a GPS position is. */
function AccuracyCircle({ lat, lng, radius }: LatLng & { radius: number }) {
  const { map, round } = useMap();
  useEffect(() => {
    if (!map || map.getSource("accuracy")) return;
    map.addSource("accuracy", { type: "geojson", data: circle({ lat, lng }, radius) });
    map.addLayer({ id: "accuracy", type: "fill", source: "accuracy", paint: { "fill-color": "#0ea5a4", "fill-opacity": 0.14, "fill-outline-color": "#0b7c7b" } });
    return () => {
      // After a change of style the layer is already gone, and after leaving the page so is the map.
      if (!map.style || !map.getLayer("accuracy")) return;
      map.removeLayer("accuracy");
      map.removeSource("accuracy");
    };
  }, [map, round, lat, lng, radius]);
  return null;
}

/** GeoJSON has no circles: 48 corners look like one. */
export function circle({ lat, lng }: LatLng, radiusM: number): GeoJSON.Feature<GeoJSON.Polygon> {
  const dLat = radiusM / 111_320;
  const dLng = dLat / Math.cos((lat * Math.PI) / 180);
  const ring = Array.from({ length: 49 }, (_, i) => {
    const a = (i / 48) * 2 * Math.PI;
    return [lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)];
  });
  return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } };
}

function Follow({ value }: { value: LatLng | null }) {
  const { map } = useMap();
  const go = useEffectEvent(() => {
    if (map && value) map.easeTo({ center: value, zoom: Math.max(map.getZoom(), 16), duration: 700 });
  });
  useEffect(() => go(), [map, value?.lat, value?.lng]);
  return null;
}

/** Choose a place: tap the map, drag the pin or search (FR-05, FR-06). */
export function LocationPickerMap({ value, accuracy, onChange, label = "Map to place a pin on", height = "h-80 sm:h-96" }: {
  value: LatLng | null;
  accuracy?: number | null;
  onChange: (lat: number, lng: number) => void;
  label?: string;
  height?: string;
}) {
  return (
    <MapFrame label={label} height={height} center={value ?? KOCHI} zoom={value ? 16 : 12} onClick={(at) => onChange(at.lat, at.lng)}>
      <PlaceSearch label="Search a place on the map" onPick={(p) => onChange(p.lat, p.lng)} />
      <Follow value={value} />
      {value && !!accuracy && accuracy < 2000 && <AccuracyCircle {...value} radius={accuracy} />}
      {value && <Pin {...value} title="Chosen location. Drag to adjust" onMove={onChange} />}
    </MapFrame>
  );
}

/** One place that cannot be changed. */
export function SingleLocationMap({ lat, lng, height = "h-72" }: LatLng & { height?: string }) {
  return (
    <MapFrame label="Map of the reported location" height={height} center={{ lat, lng }} zoom={16} scrollsPage>
      <Follow value={{ lat, lng }} />
      <Pin lat={lat} lng={lng} title="Reported location" />
    </MapFrame>
  );
}
