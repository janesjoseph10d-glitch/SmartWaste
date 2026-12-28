"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { BrickWall, Camera, Check, CheckCircle2, CircleHelp, ImagePlus, Leaf, LocateFixed, Milk, Trash2, X, type LucideIcon } from "lucide-react";
import { CameraCapture, canUseLiveCamera } from "@/components/camera-capture";
import { LocationPickerMap } from "@/components/map";
import { Toast } from "@/components/toast";
import { FormMessage } from "@/components/form-message";
import { Meadow, Sprig } from "@/components/leaf-art";
import { SEVERITY_BANDS, SEVERITY_LABELS, type SeverityBand } from "@/lib/constants";
import { Button, LinkSpinner } from "@/components/button";

type Category = { id: number; name: string; description: string | null };
type Loc = { lat: number; lng: number };
type GpsState = "idle" | "locating" | "ok" | "denied" | "unavailable" | "insecure";

const MAX_PHOTOS = 3;

/** Icon for a category, matched on its name so categories added later still get a sensible one. */
function categoryIcon(name: string): LucideIcon {
  const n = name.toLowerCase();
  if (/construct|debris|rubble/.test(n)) return BrickWall;
  if (/organic|food|garden/.test(n)) return Leaf;
  if (/plastic/.test(n)) return Milk;
  return Trash2;
}

type Device = "iphone" | "android" | "desktop";
const noSubscribe = () => () => {};
function detectDevice(): Device {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "iphone";
  return /Android/.test(ua) ? "android" : "desktop";
}
/** How to unblock location, for the device the page is open on. */
const UNBLOCK_STEPS: Record<Device, string> = {
  desktop: "Click the icon to the left of the address bar, set Location to Allow, then reload the page.",
  android: "Tap ⋮ → Settings → Site settings → Location, find this site and set it to Allow, then reload.",
  iphone: "Open Settings → Privacy & Security → Location Services → Safari Websites and choose While Using the App, then reload.",
};
const ACCEPT = "image/jpeg,image/png,image/webp";

/** Citizen report form (FR-04 … FR-09): photos, GPS or map pin, category, size estimate, upload progress. */
export function ReportForm({ categories, maxUploadMb }: { categories: Category[]; maxUploadMb: number }) {
  const [photos, setPhotos] = useState<{ file: File; url: string }[]>([]);
  const [loc, setLoc] = useState<Loc | null>(null);
  const [source, setSource] = useState<"GPS" | "MAP_PIN">("GPS");
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [gps, setGps] = useState<GpsState>("locating");
  const [categoryId, setCategoryId] = useState<string>("");
  const [severity, setSeverity] = useState<SeverityBand | "">("");
  const [description, setDescription] = useState("");
  const [addressText, setAddressText] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [done, setDone] = useState<{ id: number; referenceNo: string } | null>(null);
  const router = useRouter();
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  // Revoke preview URLs on unmount (removed photos are revoked in removePhoto).
  const photosRef = useRef(photos);
  useEffect(() => { photosRef.current = photos; }, [photos]);
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  function addFiles(list: FileList | File[] | null) {
    if (!list) return;
    const errs: string[] = [];
    // Read from the ref: the in-app camera adds photos one by one in quick succession.
    const next = [...photosRef.current];
    for (const f of Array.from(list)) {
      if (next.length >= MAX_PHOTOS) {
        errs.push(`Up to ${MAX_PHOTOS} photos per report.`);
        break;
      }
      if (!ACCEPT.split(",").includes(f.type)) errs.push(`${f.name}: use a JPEG, PNG or WebP photo.`);
      else if (f.size > maxUploadMb * 1024 * 1024) errs.push(`${f.name}: larger than ${maxUploadMb} MB.`);
      else next.push({ file: f, url: URL.createObjectURL(f) });
    }
    photosRef.current = next;
    setPhotos(next);
    setFields((x) => ({ ...x, photos: errs.join(" ") }));
  }

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraMax, setCameraMax] = useState(MAX_PHOTOS);
  const closeCamera = useCallback(() => setCameraOpen(false), []);
  function openCamera() {
    if (canUseLiveCamera()) {
      setCameraMax(MAX_PHOTOS - photos.length);
      setCameraOpen(true);
    }
    else cameraRef.current?.click(); // plain-http link: use the phone's camera app
  }

  function removePhoto(i: number) {
    URL.revokeObjectURL(photos[i].url);
    const next = photos.filter((_, j) => j !== i);
    photosRef.current = next;
    setPhotos(next);
  }

  // Each request gets an id so a slow, older request can't overwrite a newer one.
  const reqId = useRef(0);

  /** Asks the browser for a position; state is only updated from the async callbacks. */
  function requestPosition() {
    const id = ++reqId.current;
    const set = (s: GpsState) => setTimeout(() => id === reqId.current && setGps(s), 0);
    // Browsers only allow location on https (or localhost). Over a plain-http Wi-Fi link the
    // request is refused silently, so say why instead of reporting "permission denied".
    if (!window.isSecureContext) return set("insecure");
    if (!("geolocation" in navigator)) return set("unavailable");

    // Report a blocked permission at once instead of waiting for a timeout.
    navigator.permissions?.query({ name: "geolocation" }).then((p) => p.state === "denied" && set("denied")).catch(() => {});

    const ok = (pos: GeolocationPosition) => {
      if (id !== reqId.current) return;
      setLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setAccuracy(Math.round(pos.coords.accuracy));
      setSource("GPS");
      setGps("ok");
      setFields((x) => ({ ...x, latitude: "" }));
    };
    const fail = (e: GeolocationPositionError) => set(e.code === e.PERMISSION_DENIED ? "denied" : "unavailable");
    // First try precise GPS; indoors it often times out, so fall back to a network fix.
    navigator.geolocation.getCurrentPosition(
      ok,
      (err) => {
        if (id !== reqId.current) return;
        if (err.code === err.PERMISSION_DENIED) return set("denied");
        navigator.geolocation.getCurrentPosition(ok, fail, { enableHighAccuracy: false, timeout: 10000, maximumAge: 120000 });
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 },
    );
  }

  const [tries, setTries] = useState(0);
  const device = useSyncExternalStore(noSubscribe, detectDevice, () => "desktop" as Device);
  function locate() {
    setTries((t) => t + 1);
    setGps("locating");
    requestPosition();
  }

  // Try GPS once on load; the map pin is always available as a fallback (FR-06).
  useEffect(() => {
    requestPosition();
  }, []);

  function pin(lat: number, lng: number) {
    // A GPS answer still on its way must not move the pin the person just placed.
    reqId.current++;
    setGps((g) => (g === "locating" ? "ok" : g));
    setLoc({ lat, lng });
    setSource("MAP_PIN");
    setAccuracy(null);
    setFields((x) => ({ ...x, latitude: "" }));
  }

  const [sends, setSends] = useState(0); // a new message each time, even with the same words
  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSends((n) => n + 1);
    const errs: Record<string, string> = {};
    if (photos.length === 0) errs.photos = "Add at least one photo of the waste.";
    if (!loc) errs.latitude = "Share your location or tap the map to place a pin.";
    setFields(errs);
    setError(null);
    if (Object.keys(errs).length) {
      setError("Please fix the highlighted fields.");
      return;
    }

    const fd = new FormData();
    photos.forEach((p) => fd.append("photos", p.file));
    fd.append("latitude", String(loc!.lat));
    fd.append("longitude", String(loc!.lng));
    fd.append("locationSource", source);
    if (accuracy != null) fd.append("locationAccuracy", String(accuracy));
    fd.append("categoryId", categoryId);
    if (severity) fd.append("severity", severity);
    if (description.trim()) fd.append("description", description.trim());
    if (addressText.trim()) fd.append("addressText", addressText.trim());

    // XHR (not fetch) so we can show upload progress on slow mobile connections.
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/v1/reports");
    xhr.upload.onprogress = (ev) => ev.lengthComputable && setProgress(Math.round((ev.loaded / ev.total) * 100));
    xhr.onerror = () => {
      setProgress(null);
      setError("Upload failed — check your connection and try again. Your photos and details are still here.");
    };
    xhr.onload = () => {
      setProgress(null);
      let body: { ok?: boolean; data?: { id: number; referenceNo: string }; error?: { message?: string; details?: unknown } } | null = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* non-JSON */
      }
      if (xhr.status === 401) {
        router.push("/login?next=/citizen/reports/new");
        return;
      }
      if (xhr.status >= 200 && xhr.status < 300 && body?.ok && body.data) {
        setDone(body.data);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      setError(body?.error?.message ?? `Submission failed (${xhr.status}).`);
      const d = body?.error?.details;
      if (d && typeof d === "object") setFields(d as Record<string, string>);
    };
    setProgress(0);
    xhr.send(fd);
  }

  if (done) {
    return (
      <>
      <Toast title="Report submitted successfully">
        Reference <span className="font-mono font-semibold text-foreground">{done.referenceNo}</span>. We&apos;ll notify you as it moves to cleanup.
      </Toast>
      <div className="card relative mx-auto max-w-xl overflow-hidden text-center" role="status">
        <Sprig className="pointer-events-none absolute -left-10 -top-12 w-36 rotate-[150deg] opacity-25" />
        <div className="relative px-6 pt-10 sm:px-8">
          <svg aria-hidden viewBox="0 0 96 96" className="mx-auto h-24 w-24" fill="none">
            <circle className="tick-disc" cx="48" cy="48" r="46" fill="var(--mint)" />
            <circle className="tick-disc" cx="48" cy="48" r="34" fill="var(--emerald)" />
            <circle className="tick-ring" cx="48" cy="48" r="41" pathLength={1} stroke="var(--eco)" strokeWidth="3" transform="rotate(-90 48 48)" />
            <path className="tick-mark" d="M33 49l10.5 10.5L64 38.5" pathLength={1} stroke="#ffffff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <h2 className="mt-4 text-[26px] font-bold leading-tight">Report submitted</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">Staff will review it shortly. You will get a notification each time its status changes.</p>
          <div className="mt-4 rounded-[var(--radius-tile)] border border-eco/30 bg-mint/50 px-4 py-3">
            <p className="text-xs text-muted">Your reference number</p>
            <p className="mt-1 select-all font-mono text-[21px] font-semibold text-foreground">{done.referenceNo}</p>
          </div>
          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            <Link href={`/citizen/reports/${done.id}`} className="btn-primary min-h-12"><LinkSpinner />Track report</Link>
            <button type="button" className="btn-secondary min-h-12" onClick={() => window.location.reload()}>Report another</button>
          </div>
        </div>
        <Meadow className="mt-6 h-auto" />
      </div>
      </>
    );
  }

  const busy = progress !== null;
  return (
    <form noValidate onSubmit={submit} className="space-y-(--gap)">
      {error && <FormMessage key={sends} kind="error">{error}</FormMessage>}

      {/* 1. Photos */}
      <fieldset className="card pad">
        <legend className="sr-only">Photos</legend>
        <h2 className="section-title">1. Photo of the waste <span className="text-danger">*</span></h2>
        <p className="hint">Up to {MAX_PHOTOS} photos, JPEG/PNG/WebP, max {maxUploadMb} MB each. Location data inside photos is removed when stored.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {photos.map((p, i) => (
            <div key={p.url} className="pop-in relative aspect-square w-[calc(50%-6px)] overflow-hidden rounded-xl border border-border sm:w-32">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={`Selected photo ${i + 1}`} className="h-full w-full object-cover" />
              <Button
                type="button"
                onClick={() => removePhoto(i)}
                className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-night/70 text-white transition-colors hover:bg-night/90"
                aria-label={`Remove photo ${i + 1}`}
                loading={busy}
              >
                <X size={16} strokeWidth={2} />
              </Button>
            </div>
          ))}
          {photos.length < MAX_PHOTOS && (
            <div className={`flex w-full flex-col gap-2 ${photos.length === 0 ? "items-stretch rounded-[var(--radius-tile)] border-2 border-dashed border-eco/50 bg-mint/40 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-center sm:p-6" : "sm:w-auto"}`}>
              {photos.length === 0 && (
                <span aria-hidden className="mx-auto mb-1 flex h-14 w-14 items-center justify-center rounded-full bg-white text-brand shadow-[var(--shadow-sm)] sm:mx-0 sm:mb-0 sm:mr-2">
                  <Camera size={24} strokeWidth={1.75} />
                </span>
              )}
              <button type="button" className="btn-primary" onClick={openCamera} disabled={busy}>
                <Camera aria-hidden size={16} strokeWidth={1.75} />Take photo
              </button>
              <button type="button" className="btn-mint" onClick={() => galleryRef.current?.click()} disabled={busy}>
                <ImagePlus aria-hidden size={16} strokeWidth={1.75} />Choose from gallery
              </button>
            </div>
          )}
        </div>
        <input ref={cameraRef} type="file" accept={ACCEPT} capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
        <input ref={galleryRef} type="file" accept={ACCEPT} multiple className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
        <CameraCapture
          open={cameraOpen}
          max={cameraMax}
          onCapture={(f) => addFiles([f])}
          onClose={closeCamera}
          onFallback={() => cameraRef.current?.click()}
        />
        {fields.photos && <p className="field-error" role="alert">{fields.photos}</p>}
      </fieldset>

      {/* 2. Location */}
      <fieldset className="card pad">
        <legend className="sr-only">Location</legend>
        <h2 className="section-title">2. Location <span className="text-danger">*</span></h2>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm" aria-live="polite">
          {gps === "locating" && <span className="text-muted">Finding your location…</span>}
          {gps === "ok" && source === "GPS" && loc && (
            <span className="inline-flex items-center gap-1.5 text-brand-ink"><CheckCircle2 aria-hidden size={16} strokeWidth={1.75} />GPS location captured{accuracy != null ? ` (±${accuracy} m)` : ""}. Drag the pin if it is off.</span>
          )}
          {source === "MAP_PIN" && loc && <span className="inline-flex items-center gap-1.5 text-brand-ink"><CheckCircle2 aria-hidden size={16} strokeWidth={1.75} />Pin placed on the map</span>}
          <Button type="button" className="btn-secondary btn-sm" onClick={locate} disabled={busy} loading={gps === "locating"} always>
            <LocateFixed aria-hidden size={14} strokeWidth={1.75} />
            {gps === "locating" ? "Locating…" : "Use my current location"}
          </Button>
        </div>
        {(gps === "denied" || gps === "unavailable" || gps === "insecure") && (
          // Keyed by request so each click re-plays the entrance and the user sees it responded.
          <div key={tries} className="enter mt-3 rounded-[var(--radius-button)] border border-amber/40 bg-warning-soft px-3 py-3 text-xs leading-5 text-warning-ink" role="alert">
            {gps === "denied" ? (
              <>
                <p className="font-semibold">Location is blocked for this site</p>
                <p className="mt-1">Your browser won&apos;t ask again by itself. {UNBLOCK_STEPS[device]}</p>
              </>
            ) : gps === "insecure" ? (
              <p>Browsers only share location over a secure (https) link, and this page was opened over plain http.</p>
            ) : (
              <p>Could not get your location. Check that location services are turned on for this device and the browser.</p>
            )}
            <p className="mt-1.5">Or {loc ? "drag the pin to where the waste is." : "tap the map to place a pin where the waste is."}</p>
          </div>
        )}
        <div className="mt-4">
          <LocationPickerMap value={loc} accuracy={accuracy} onChange={pin} />
        </div>
        {loc && (
          <p className="hint font-mono">
            {loc.lat.toFixed(6)}, {loc.lng.toFixed(6)}
          </p>
        )}
        {fields.latitude && <p className="field-error" role="alert">{fields.latitude}</p>}
        <div className="mt-4">
          <label htmlFor="addressText" className="label">Landmark or address <span className="font-normal text-muted">(optional)</span></label>
          <input id="addressText" className="input" maxLength={200} value={addressText} onChange={(e) => setAddressText(e.target.value)} placeholder="e.g. Near Vyttila bus stop" />
        </div>
      </fieldset>

      {/* 3. Details */}
      <fieldset className="card pad">
        <legend className="sr-only">Details</legend>
        <h2 className="section-title">3. What kind of waste?</h2>
        <p className="hint">Pick the closest match. If you&apos;re not sure, staff will decide.</p>
        <div className="mt-4 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Waste category">
          {[
            ...categories.map((c) => ({ v: String(c.id), name: c.name, desc: c.description, Icon: categoryIcon(c.name) })),
            { v: "", name: "Not sure", desc: "Staff will decide the category.", Icon: CircleHelp },
          ].map(({ v, name, desc, Icon }) => {
            const on = categoryId === v;
            const unsure = v === "";
            return (
              <label
                key={v || "unsure"}
                className={`relative flex cursor-pointer rounded-[var(--radius-button)] border p-3 transition-[border-color,background-color,box-shadow,transform] duration-200 active:scale-[0.98] has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-brand/25  ${
                  unsure ? "col-span-2 items-center gap-3" : "flex-col gap-2 sm:flex-row sm:items-start sm:gap-3"
                } ${on ? "border-brand bg-brand-soft shadow-[0_0_0_1px_var(--brand)]" : "border-border bg-surface hover:border-brand/40 hover:bg-brand-soft"}`}
              >
                <input type="radio" name="category" value={v} checked={on} onChange={() => setCategoryId(v)} className="sr-only" />
                <span
                  aria-hidden
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors duration-200 ${on ? "tab-hop bg-brand-fill text-white" : "bg-raised text-brand"}`}
                >
                  <Icon size={19} strokeWidth={1.9} />
                </span>
                <span className="min-w-0 pr-5">
                  <span className="block text-sm font-semibold leading-5 text-foreground">{name}</span>
                  {desc && <span className="mt-0.5 block text-xs leading-[17px] text-muted">{desc}</span>}
                </span>
                <span
                  aria-hidden
                  className={`absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full border transition-all duration-200 ${on ? "scale-100 border-brand bg-brand-fill text-white" : "scale-90 border-border-strong bg-surface text-transparent"}`}
                >
                  <Check size={12} strokeWidth={3} />
                </span>
              </label>
            );
          })}
        </div>

        <h3 className="mt-6 text-sm font-semibold text-foreground">Approximate size <span className="font-normal text-muted">(optional, a visual estimate)</span></h3>
        <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Approximate size">
          {SEVERITY_BANDS.map((s) => (
            <label key={s} className={`cursor-pointer rounded-[14px] border px-3 py-2 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand ${severity === s ? "border-brand bg-brand-soft" : "border-border-strong hover:bg-raised"}`}>
              <input type="radio" name="severity" value={s} checked={severity === s} onChange={() => setSeverity(s)} className="sr-only" />
              {SEVERITY_LABELS[s]}
            </label>
          ))}
          {severity && (
            <button type="button" className="text-xs text-muted underline" onClick={() => setSeverity("")}>Clear</button>
          )}
        </div>

        <div className="mt-6">
          <label htmlFor="description" className="label">Description <span className="font-normal text-muted">(optional)</span></label>
          <textarea id="description" rows={3} maxLength={1000} className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Anything that helps the team find or handle it" aria-describedby="desc-count" />
          <p id="desc-count" className="hint text-right">{description.length}/1000</p>
          {fields.description && <p className="field-error">{fields.description}</p>}
        </div>
      </fieldset>

      {busy && (
        <div className="card pad" role="status" aria-live="polite">
          <div className="flex justify-between text-sm">
            <span>{progress! < 100 ? "Uploading…" : "Processing…"}</span>
            <span className="font-mono">{progress}%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-raised" aria-hidden>
            <div className="h-full bg-brand-fill transition-[width]" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Link href="/citizen" className="btn-secondary min-h-12 sm:min-h-10"><LinkSpinner />Cancel</Link>
        <Button type="submit" className="btn-primary min-h-12 px-6 sm:min-h-10" loading={busy}>
          {busy ? "Submitting…" : "Submit report"}
        </Button>
      </div>
    </form>
  );
}
