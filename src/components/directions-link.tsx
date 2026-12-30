"use client";

import { useRef, useState } from "react";
import { Navigation } from "lucide-react";
import { osmDirectionsLink } from "@/lib/geo/osm-links";
import { Spinner } from "./button";

/**
 * Opens directions on OpenStreetMap from where the worker is now. OpenStreetMap does not fill in the
 * start by itself, so the position is read here first. Without one, only the destination is filled in.
 */
export function DirectionsLink({ lat, lng }: { lat: number; lng: number }) {
  const [locating, setLocating] = useState(false);
  const request = useRef(0);
  const to = { lat, lng };

  function onClick(e: React.MouseEvent<HTMLAnchorElement>) {
    const id = ++request.current;
    // A second tap while waiting goes straight there; so do ctrl/shift-clicks and plain-http pages.
    if (locating || e.ctrlKey || e.metaKey || e.shiftKey || !window.isSecureContext || !("geolocation" in navigator)) {
      setLocating(false);
      return;
    }
    e.preventDefault();
    setLocating(true);
    const go = (url: string) => {
      if (id !== request.current) return;
      setLocating(false);
      const tab = window.open(url, "_blank");
      if (tab) tab.opener = null;
      else window.location.href = url; // the browser blocked a new tab because the position took a while
    };
    navigator.geolocation.getCurrentPosition(
      (pos) => go(osmDirectionsLink(to, { lat: pos.coords.latitude, lng: pos.coords.longitude })),
      () => go(osmDirectionsLink(to)),
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 },
    );
  }

  return (
    <a className="btn-mint btn-sm" href={osmDirectionsLink(to)} target="_blank" rel="noreferrer" aria-busy={locating || undefined} onClick={onClick}>
      {locating && <Spinner size={14} />}
      <Navigation aria-hidden size={14} strokeWidth={1.75} />
      Open in OpenStreetMap
    </a>
  );
}
