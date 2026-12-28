export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
}

/** Round profile picture, or the user's initials. Decorative: the name is always shown beside it. */
export function Avatar({ name, url, className = "h-10 w-10 text-sm", tone = "bg-mint text-forest" }: { name: string; url: string | null; className?: string; tone?: string }) {
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold ${tone} ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : initials(name)}
    </span>
  );
}
