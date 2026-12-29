"use client";

import { useCallback, useState } from "react";
import { ImageOff } from "lucide-react";

/** Image that reports when it cannot be shown, also when it failed before the page's scripts had started. */
function Img({ src, alt, className, onFail }: { src: string; alt: string; className: string; onFail: () => void }) {
  const early = useCallback((el: HTMLImageElement | null) => {
    // Its error event was missed: asking for it again brings the event back.
    if (el?.complete && el.naturalWidth === 0) el.src = el.getAttribute("src") ?? "";
  }, []);
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={early} src={src} alt={alt} className={className} loading="lazy" onError={onFail} />;
}

/** Why a photo did not load. The image itself cannot say, so its address is asked once more. */
async function reason(src: string): Promise<string> {
  try {
    const res = await fetch(src, { credentials: "same-origin" });
    if (res.ok) return "This photo could not be opened.";
    const body = (await res.json()) as { error?: { message?: string } };
    return body.error?.message ?? "This photo could not be loaded.";
  } catch {
    return "This photo could not be loaded. Check your connection.";
  }
}

/** Report photo that opens full size. If it fails, a note with the reason instead of a link to an error page. */
export function ReportPhoto({ src, alt }: { src: string; alt: string }) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState<string | null>(null);
  if (failed !== null)
    return (
      <div role="group" aria-label={`${alt}: not available`} className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 p-3 text-center text-xs text-secondary">
        <ImageOff aria-hidden size={22} strokeWidth={1.75} className="shrink-0" />
        <p role="status">{failed}</p>
        <button
          type="button"
          className="btn-secondary btn-sm shrink-0"
          onClick={() => {
            setFailed(null);
            setAttempt((n) => n + 1);
          }}
        >
          Try again
        </button>
      </div>
    );
  return (
    <a href={src} target="_blank" rel="noreferrer" className="group block overflow-hidden">
      <Img
        key={attempt}
        src={src}
        alt={alt}
        className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-105"
        onFail={() => {
          setFailed("This photo could not be loaded.");
          void reason(src).then((r) => setFailed((f) => (f === null ? f : r)));
        }}
      />
    </a>
  );
}

/** Small picture in a list row; decorative, the row says what it is. */
export function Thumb({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  const size = "h-16 w-16 shrink-0 rounded-xl sm:h-20 sm:w-20";
  return failed ? (
    <div className={`${size} flex items-center justify-center bg-raised text-muted`}>
      <ImageOff aria-hidden size={20} strokeWidth={1.75} />
    </div>
  ) : (
    <Img src={src} alt="" className={`${size} object-cover`} onFail={() => setFailed(true)} />
  );
}

/** Profile picture, or the initials when it cannot be shown. */
export function AvatarImage({ src, initials }: { src: string; initials: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  return failed === src ? initials : <Img key={src} src={src} alt="" className="h-full w-full object-cover" onFail={() => setFailed(src)} />;
}
