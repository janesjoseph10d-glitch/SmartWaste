"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { RefreshCw, X, Zap, ZapOff } from "lucide-react";
import { useFocusTrap } from "@/lib/client/focus-trap";

type ZoomCaps = { min: number; max: number };
type Facing = "environment" | "user";

const PRESETS = [0.5, 1, 2, 5];

/** True when the browser can show a live camera preview (needs https or localhost). */
export function canUseLiveCamera() {
  return typeof window !== "undefined" && window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
}

/**
 * Full-screen in-app camera with a phone-camera layout: live preview, focus corners,
 * zoom pills, shutter, last-shot thumbnail and a flip button.
 * Calls onCapture for every shot; closes itself once `max` shots are taken.
 * If the camera can't be opened, offers onFallback (the phone's own camera app).
 */
export function CameraCapture(props: {
  open: boolean;
  max: number;
  onCapture: (file: File) => void;
  onClose: () => void;
  onFallback: () => void;
}) {
  // Mounted only while open, so every session starts with fresh state.
  if (!props.open || typeof document === "undefined") return null;
  return createPortal(<CameraView {...props} />, document.body);
}

function CameraView({
  max,
  onCapture,
  onClose,
  onFallback,
}: {
  max: number;
  onCapture: (file: File) => void;
  onClose: () => void;
  onFallback: () => void;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<Facing>("environment");
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [zoomCaps, setZoomCaps] = useState<ZoomCaps | null>(null);
  const [zoom, setZoom] = useState(1);
  const [torchOk, setTorchOk] = useState(false);
  const [torch, setTorch] = useState(false);
  const [shots, setShots] = useState<string[]>([]);
  const [flash, setFlash] = useState(false);
  const saving = useRef(false);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  // Start (or restart on flip) the camera stream while open.
  useEffect(() => {
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1440 } } })
      .then((stream) => {
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        const caps = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { zoom?: { min: number; max: number }; torch?: boolean };
        setZoomCaps(caps.zoom ? { min: caps.zoom.min, max: caps.zoom.max } : null);
        setTorchOk(!!caps.torch);
        setTorch(false);
        setZoom(1);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      })
      .catch((e: DOMException) => {
        if (cancelled) return;
        setError(
          e.name === "NotAllowedError"
            ? "Camera permission was denied. Allow the camera for this site in your browser settings."
            : e.name === "NotFoundError"
              ? "No camera was found on this device."
              : "The camera could not be started.",
        );
      });
    return () => {
      cancelled = true;
      stop();
    };
  }, [facing, stop]);

  // Lock page scroll and close on Escape.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  useFocusTrap(dialog, true);

  // Thumbnails stay valid until the camera closes, and closing it early cancels the automatic close.
  const urls = useRef<string[]>([]);
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(closing.current);
      urls.current.forEach((u) => URL.revokeObjectURL(u));
      urls.current = [];
    };
  }, []);

  const zoomOptions = zoomCaps
    ? PRESETS.filter((z) => z >= zoomCaps.min - 0.01 && z <= zoomCaps.max + 0.01)
    : [1, 2, 3]; // digital zoom when the camera has no zoom control
  const digital = zoomCaps ? 1 : zoom;

  async function pickZoom(z: number) {
    setZoom(z);
    const track = streamRef.current?.getVideoTracks()[0];
    if (zoomCaps && track) {
      try {
        await track.applyConstraints({ advanced: [{ zoom: z } as MediaTrackConstraintSet] });
      } catch {
        /* unsupported value: keep preview as is */
      }
    }
  }

  async function toggleTorch() {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] });
      setTorch(!torch);
    } catch {
      setTorchOk(false);
    }
  }

  function shoot() {
    const v = videoRef.current;
    if (!v || !v.videoWidth || saving.current || shots.length >= max) return;
    saving.current = true; // a quick double tap must not count one shot twice
    const sw = v.videoWidth / digital;
    const sh = v.videoHeight / digital;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(sw);
    canvas.height = Math.round(sh);
    canvas.getContext("2d")!.drawImage(v, (v.videoWidth - sw) / 2, (v.videoHeight - sh) / 2, sw, sh, 0, 0, sw, sh);
    setFlash(true);
    setTimeout(() => setFlash(false), 140);
    canvas.toBlob(
      (blob) => {
        saving.current = false;
        if (!blob) return;
        const file = new File([blob], `photo-${Date.now()}.jpg`, { type: "image/jpeg" });
        onCapture(file);
        if (!mounted.current) return; // closed while the photo was being saved
        const url = URL.createObjectURL(blob);
        urls.current.push(url);
        const next = [...shots, url];
        setShots(next);
        if (next.length >= max) closing.current = setTimeout(onClose, 250);
      },
      "image/jpeg",
      0.9,
    );
  }

  const last = shots[shots.length - 1];
  const left = max - shots.length;

  return (
    <div ref={dialog} role="dialog" aria-modal="true" aria-label="Camera" className="fixed inset-0 z-[1000] flex flex-col overflow-hidden bg-night text-white select-none">
      {/* Preview */}
      <div className="absolute inset-x-3 bottom-[208px] top-[calc(max(env(safe-area-inset-top),16px)+52px)] overflow-hidden rounded-[24px] border border-white/20 bg-black">
      <video
        ref={videoRef}
        playsInline
        muted
        onLoadedData={() => setReady(true)}
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-200"
        style={{ transform: `scale(${digital}) ${facing === "user" ? "scaleX(-1)" : ""}` }}
      />
      <div aria-hidden className={`pointer-events-none absolute inset-0 bg-white transition-opacity duration-150 ${flash ? "opacity-70" : "opacity-0"}`} />
      {!ready && !error && <span aria-hidden className="scan-line absolute inset-x-[11%] h-0.5 rounded-full bg-eco shadow-[0_0_14px_2px_rgba(16,185,129,0.6)]" />}
      </div>

      {/* Top bar */}
      <div className="relative z-10 flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),16px)]">
        <button type="button" onClick={onClose} aria-label="Close camera" className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 backdrop-blur-md">
          <X size={20} strokeWidth={2} />
        </button>
        <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium tabular-nums backdrop-blur-md">
          {left} photo{left === 1 ? "" : "s"} left
        </span>
        {torchOk ? (
          <button type="button" onClick={toggleTorch} aria-label={torch ? "Turn flash off" : "Turn flash on"} aria-pressed={torch} className={`flex h-10 w-10 items-center justify-center rounded-full backdrop-blur-md ${torch ? "bg-[#84cc16] text-night" : "bg-white/15"}`}>
            {torch ? <Zap size={18} strokeWidth={2} /> : <ZapOff size={18} strokeWidth={2} />}
          </button>
        ) : (
          <span className="h-10 w-10" />
        )}
      </div>

      {/* Viewfinder corners */}
      <div aria-hidden className="pointer-events-none relative z-10 mx-auto my-6 w-[78%] max-w-md flex-1">
        <span className="absolute left-0 top-0 h-9 w-9 rounded-tl-xl border-l-[3px] border-t-[3px] border-eco" />
        <span className="absolute right-0 top-0 h-9 w-9 rounded-tr-xl border-r-[3px] border-t-[3px] border-eco" />
        <span className="absolute bottom-0 left-0 h-9 w-9 rounded-bl-xl border-b-[3px] border-l-[3px] border-eco" />
        <span className="absolute bottom-0 right-0 h-9 w-9 rounded-br-xl border-b-[3px] border-r-[3px] border-eco" />
      </div>

      {error && (
        <div className="absolute inset-x-6 top-1/3 z-20 rounded-2xl bg-night/85 p-5 text-center backdrop-blur-md" role="alert">
          <p className="text-sm">{error}</p>
          <button type="button" onClick={() => { onClose(); onFallback(); }} className="mt-4 rounded-full bg-white px-4 py-2 text-sm font-semibold text-forest">
            Use the phone&apos;s camera app
          </button>
        </div>
      )}

      {/* Controls */}
      <div className="relative z-10 pb-[max(env(safe-area-inset-bottom),20px)] pt-4">
        {zoomOptions.length > 1 && (
          <div className="mx-auto mb-4 flex w-fit items-center gap-1 rounded-full bg-white/12 p-1 backdrop-blur-md" role="radiogroup" aria-label="Zoom">
            {zoomOptions.map((z) => {
              const on = zoom === z;
              return (
                <button
                  key={z}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => pickZoom(z)}
                  className={`flex items-center justify-center rounded-full text-[12px] font-semibold tabular-nums transition-all ${on ? "h-9 w-9 bg-eco text-night" : "h-7 w-7 bg-white/15 text-white/90"}`}
                >
                  {z}{on ? "×" : ""}
                </button>
              );
            })}
          </div>
        )}

        <p className="mb-4 text-center text-xs font-semibold text-mint">Fit the waste inside the frame</p>

        <div className="mx-auto flex max-w-md items-center justify-between px-10">
          {/* Last shot: tap to finish */}
          <button
            type="button"
            onClick={onClose}
            disabled={!last}
            aria-label={last ? "Done, use these photos" : "No photos yet"}
            className="h-12 w-12 overflow-hidden rounded-full border-2 border-white/80 bg-white/10"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {last && <img src={last} alt="" className="h-full w-full object-cover" />}
          </button>

          <button
            type="button"
            onClick={shoot}
            disabled={!ready || !!error}
            aria-label="Take photo"
            className="flex h-[76px] w-[76px] items-center justify-center rounded-full border-[4px] border-white transition-transform active:scale-95 disabled:opacity-50"
          >
            <span className="h-[60px] w-[60px] rounded-full bg-eco" />
          </button>

          <button
            type="button"
            onClick={() => {
              setReady(false);
              setError(null);
              setFacing((f) => (f === "environment" ? "user" : "environment"));
            }}
            aria-label="Switch camera"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 backdrop-blur-md"
          >
            <RefreshCw size={20} strokeWidth={2} />
          </button>
        </div>
      </div>
    </div>
  );
}
