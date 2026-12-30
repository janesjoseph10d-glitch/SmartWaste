"use client";

import { LocateFixed, MapPin, Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Spinner } from "@/components/button";
import { api } from "@/lib/client/api";
import type { Place } from "@/lib/geo/places";
import { useMap } from "./map-frame";

/** Search box with suggestions while typing. The one shown stays in the box after it has been chosen. */
export function PlaceSearch({ label, placeholder = "Search a place or address", initial = "", onPick, onClear, onMine, className = "" }: {
  label: string;
  placeholder?: string;
  initial?: string;
  onPick: (place: Place) => void;
  onClear?: () => void;
  /** Offers the device's own position as the first choice. */
  onMine?: () => void;
  className?: string;
}) {
  const { map } = useMap();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(initial);
  const [typed, setTyped] = useState(false); // not for text that was put there by a choice
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [answer, setAnswer] = useState<{ q: string; places: Place[]; error?: string } | null>(null);
  const q = text.trim().replace(/\s+/g, " ");
  const asking = typed && q.length >= 3;
  const ready = asking && answer?.q === q;

  useEffect(() => {
    if (!asking || !map) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      const { lat, lng } = map.getCenter().wrap();
      try {
        const { places } = await api<{ places: Place[] }>(`/api/v1/geo/search?${new URLSearchParams({ q, lat: String(lat), lng: String(lng) })}`, { signal: stop.signal });
        if (!stop.signal.aborted) setAnswer({ q, places });
      } catch (e) {
        if (!stop.signal.aborted) setAnswer({ q, places: [], error: (e as Error).message });
      }
      setActive(-1);
    }, 350);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [q, asking, map]);

  const places = ready ? answer.places : [];
  const mine = !!onMine && !asking;
  const count = places.length + (mine ? 1 : 0);
  const list = open && (mine || asking);

  function pick(i: number) {
    setOpen(false);
    setTyped(false);
    setActive(-1);
    if (mine && i === 0) return onMine!();
    const place = places[i - (mine ? 1 : 0)];
    if (!place) return;
    setText(place.name);
    onPick(place);
  }
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      if (count) setActive((a) => (e.key === "ArrowDown" ? (a + 1) % count : (a <= 0 ? count : a) - 1));
    } else if (e.key === "Enter") {
      e.preventDefault(); // the box can be inside a form
      if (list && count) pick(Math.max(0, active));
    } else if (e.key === "Escape" && list) {
      e.preventDefault();
      setOpen(false);
    }
  }
  const option = (i: number) => ({
    id: `${id}-${i}`,
    role: "option",
    "aria-selected": i === active,
    className: "map-option",
    onPointerDown: (e: React.PointerEvent) => e.preventDefault(), // keeps the box focused, so the list stays until the click
    onClick: () => pick(i),
  });

  return (
    <div ref={root} className={`map-search ${className}`} onBlur={(e) => !root.current?.contains(e.relatedTarget) && setOpen(false)}>
      <div className="map-glass map-field">
        {asking && !ready ? <Spinner size={18} /> : <Search aria-hidden size={18} strokeWidth={2} className="shrink-0 text-secondary" />}
        <input
          ref={input}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          maxLength={120}
          role="combobox"
          aria-label={label}
          aria-expanded={list}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
          placeholder={placeholder}
          value={text}
          onChange={(e) => { setText(e.target.value); setTyped(true); setOpen(true); setActive(-1); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {text && <button type="button" aria-label="Clear search" onClick={() => { setText(""); setTyped(false); setAnswer(null); onClear?.(); input.current?.focus(); }}><X aria-hidden size={16} strokeWidth={2} /></button>}
      </div>
      {list && (
        <div className="map-glass map-results">
          <ul id={`${id}-list`} role="listbox" aria-label={label}>
            {mine && <li {...option(0)}><LocateFixed aria-hidden size={18} strokeWidth={1.75} /><span className="font-display text-base font-bold">My location</span></li>}
            {places.map((p, i) => (
              <li key={p.id} {...option(i + (mine ? 1 : 0))}>
                <MapPin aria-hidden size={18} strokeWidth={1.75} />
                <span className="min-w-0"><span className="block truncate font-display text-base font-bold">{p.name}</span><span className="block truncate text-sm text-muted">{p.detail}</span></span>
              </li>
            ))}
          </ul>
          {asking && (
            <p role="status" className={ready && places.length ? "sr-only" : "px-3 py-3 text-sm text-muted"}>
              {!ready ? "Searching…" : answer.error ?? (places.length ? `${places.length} places found` : `Nothing found for “${q}”. Check the spelling or add the town.`)}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
