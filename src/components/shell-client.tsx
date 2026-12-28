"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  BarChart3,
  ClipboardList,
  FileClock,
  Home,
  Layers,
  LayoutDashboard,
  List,
  LogOut,
  Map,
  Menu,
  Recycle,
  Settings,
  User,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/client/api";
import { hasDrafts, trackDrafts } from "@/lib/client/drafts";
import { useFocusTrap } from "@/lib/client/focus-trap";
import { Button } from "@/components/button";
import { useTappedIndex } from "@/components/pill-tabs";

export type NavItem = { href: string; label: string; /** Used where space is tight (phone tab bar). */ short?: string; icon: string; exact?: boolean };

const ICONS: Record<string, LucideIcon> = {
  home: Home,
  recycle: Recycle,
  list: List,
  user: User,
  tasks: ClipboardList,
  overview: LayoutDashboard,
  map: Map,
  chart: BarChart3,
  users: Users,
  layers: Layers,
  audit: FileClock,
  settings: Settings,
};

function isActive(item: NavItem, path: string) {
  return item.exact ? path === item.href : path === item.href || path.startsWith(`${item.href}/`);
}
function useActive(item: NavItem) {
  return isActive(item, usePathname());
}

/** Soft tint over a menu link from the click until its page is ready. */
function PressTint() {
  return <span aria-hidden className={`pointer-events-none absolute inset-0 rounded-[inherit] bg-current transition-opacity duration-300 ${useLinkStatus().pending ? "opacity-10" : "opacity-0"}`} />;
}

export function NavLink({ item, variant = "top", onNavigate }: { item: NavItem; variant?: "top" | "side"; onNavigate?: () => void }) {
  const active = useActive(item);
  const Icon = ICONS[item.icon] ?? List;
  const base =
    variant === "side"
      ? "flex h-11 items-center gap-3 rounded-[14px] px-3 text-sm"
      : "flex h-9 items-center rounded-full px-3.5 text-sm whitespace-nowrap";
  const tone =
    active ? "bg-brand-fill bg-(image:--gradient-button) font-semibold text-button-ink shadow-[var(--shadow-button)]" : "font-semibold text-secondary hover:bg-brand-soft hover:text-brand-ink";
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={`relative ${base} transition-[background-color,color,scale] duration-200 active:scale-[0.97] ${tone}`}
    >
      <PressTint />
      {variant === "side" && <Icon aria-hidden size={18} strokeWidth={2} className="shrink-0" />}
      {item.label}
    </Link>
  );
}

type Span = { from: number; to: number };
// Where the droplet was when the header last unmounted, for the same reason as `left` below.
let dropletAt: (Span & { time: number }) | null = null;

/**
 * Slides the droplet from `old` to where it now is. The edge in front hurries and overshoots a little, the
 * one behind follows, so the glass stretches and gathers again. Worked out beforehand and played as a
 * transform: that keeps running smoothly while the next page is being drawn.
 */
function pour(drop: HTMLElement, old: Span, now: Span) {
  const right = now.from > old.from;
  const width = now.to - now.from;
  const lag = Math.min(1, 80 / Math.abs(now.from - old.from)); // or it would cover every link on a long way
  const steps = 32;
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const x = Math.min(1, t / 0.72) - 1;
    const front = 1 + 1.9 * x ** 3 + 0.9 * x ** 2;
    const back = front + ((t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2) - front) * lag;
    const from = old.from + (now.from - old.from) * (right ? back : front);
    const to = old.to + (now.to - old.to) * (right ? front : back);
    const squash = 1 - 0.15 * Math.sin(Math.PI * t) + 0.05 * Math.sin(Math.PI * t) * t ** 2;
    return { transform: `translateX(${(from + to - now.from - now.to) / 2}px) scale(${(to - from) / width}, ${squash})` };
  });
  drop.animate(frames, { duration: 560 });
}

/**
 * Main links in the desktop header. One droplet of glass slides to a link as soon as it is clicked:
 * see pour() for how it moves and .glass-nav for how it looks.
 */
export function GlassNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  const current = items.findIndex((i) => isActive(i, path));
  const [shown, tap] = useTappedIndex(current, path);
  const track = useRef<HTMLDivElement>(null);
  const droplet = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const box = track.current!;
    const drop = droplet.current!;
    const where = (): Span => {
      const { left: x, right } = drop.getBoundingClientRect(); // as seen, so also half-way through a slide
      const start = box.getBoundingClientRect().left;
      return { from: x - start, to: right - start };
    };
    const settle = (slide: boolean) => {
      const link = box.querySelectorAll("a")[shown];
      if (!link?.offsetWidth) {
        delete box.dataset.ready; // no page of this menu is open, or the menu is hidden on this screen
        return;
      }
      const old = box.dataset.ready ? where() : dropletAt && Date.now() - dropletAt.time < 1000 ? dropletAt : null;
      const now = { from: link.offsetLeft, to: link.offsetLeft + link.offsetWidth };
      drop.getAnimations().forEach((a) => a.cancel());
      drop.style.left = `${now.from}px`;
      drop.style.width = `${now.to - now.from}px`;
      box.dataset.ready = "true";
      if (slide && old && Math.abs(old.from - now.from) > 1 && !matchMedia("(prefers-reduced-motion: reduce)").matches) pour(drop, old, now);
    };
    settle(true);
    // Fonts arriving or the window changing size move the links; follow them without sliding.
    let first = true;
    const watch = new ResizeObserver(() => {
      if (!first) settle(false);
      first = false;
    });
    watch.observe(box);
    return () => {
      watch.disconnect();
      dropletAt = box.dataset.ready ? { ...where(), time: Date.now() } : null;
    };
  }, [shown]);

  return (
    <nav aria-label="Main" className="hidden md:block">
      <div ref={track} className="glass-nav">
        <span ref={droplet} aria-hidden className="glass-drop" />
        {items.map((item, i) => (
          <Link key={item.href} href={item.href} onNavigate={() => tap(i)} aria-current={i === current ? "page" : undefined}>
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

/** Replays the page entrance on every navigation; the shell itself stays mounted. */
export function PageEnter({ children }: { children: ReactNode }) {
  return <div key={usePathname()} className="enter">{children}</div>;
}

// Where the disc was when the bar last unmounted: Profile has its own layout, so the bar is rebuilt
// on the way there and back, and the disc should carry on from where it was.
let left: { at: number; tabs: number; time: number } | null = null;

/** Floating glass tab bar on phones. One emerald disc glides to a tab as soon as it is tapped. */
export function TabBar({ items }: { items: NavItem[] }) {
  const path = usePathname();
  const current = items.findIndex((i) => isActive(i, path));
  const [shown, tap] = useTappedIndex(current, path);
  const disc = useRef<HTMLSpanElement>(null);
  const tabs = items.length;

  useLayoutEffect(() => {
    const el = disc.current!;
    const position = () => {
      const width = el.offsetWidth;
      return width ? (el.getBoundingClientRect().left - el.parentElement!.getBoundingClientRect().left) / width : null;
    };
    const to = position();
    if (left && to !== null && left.tabs === tabs && Date.now() - left.time < 1000 && Math.abs(left.at - to) > 0.01 && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.animate([{ translate: `${left.at * 100}% 0` }, { translate: `${to * 100}% 0` }], { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
    }
    return () => {
      const at = position();
      left = at === null ? null : { at, tabs, time: Date.now() };
    };
  }, [tabs]);

  return (
    <nav
      aria-label="Main"
      className="glass-bar fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] z-30 mx-auto rounded-full px-3 md:hidden"
      style={{ maxWidth: tabs * 112 }}
    >
      <div className="relative">
        <span
          ref={disc}
          aria-hidden
          className={`absolute left-0 top-2 flex justify-center transition-[translate,opacity] duration-[420ms] ease-out ${shown < 0 ? "opacity-0" : "opacity-100"}`}
          style={{ width: `${100 / tabs}%`, translate: `${Math.max(0, shown) * 100}% 0` }}
        >
          <span key={shown} className="disc-stretch h-10 w-10 rounded-full bg-brand-fill bg-(image:--gradient-button) shadow-[var(--shadow-button)]" />
        </span>
        <ul className="relative grid" style={{ gridTemplateColumns: `repeat(${tabs}, minmax(0, 1fr))` }}>
          {items.map((item, i) => {
            const on = i === shown;
            const Icon = ICONS[item.icon] ?? List;
            return (
              <li key={item.href}>
                <Link href={item.href} onNavigate={() => tap(i)} aria-current={i === current ? "page" : undefined} className={`flex h-[72px] flex-col items-center gap-1 pt-2 text-xs text-foreground max-[359px]:text-[10.5px] ${on ? "font-semibold" : "font-medium"}`}>
                  <span aria-hidden className={`flex h-10 w-10 items-center justify-center transition-[color,scale] duration-300 active:scale-90 ${on ? "tab-hop text-button-ink" : "text-secondary"}`}>
                    <Icon size={20} strokeWidth={on ? 2.25 : 1.9} />
                  </span>
                  <span className="whitespace-nowrap">{item.short ?? item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

/** Admin navigation below the lg breakpoint: a sheet from the left. */
export function AdminMenu({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  useFocusTrap(sheet, open);
  const path = usePathname();
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);
  return (
    <div className="lg:hidden">
      <button
        type="button"
        className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-white hover:bg-white/20"
        aria-label="Open menu"
        aria-expanded={open}
        aria-controls="admin-menu"
        onClick={() => setOpen(true)}
      >
        <Menu aria-hidden size={20} strokeWidth={1.75} />
      </button>
      <div
        className={`fixed inset-0 z-40 bg-night/50 transition-opacity duration-200 ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={() => setOpen(false)}
        aria-hidden
      />
      <div
        ref={sheet}
        id="admin-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Admin sections"
        inert={!open}
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col overflow-hidden on-light rounded-r-[24px] bg-surface transition-transform duration-300 ease-out ${open ? "translate-x-0 shadow-[var(--shadow-float)]" : "-translate-x-full"}`}
      >
        <div className="brand-band relative z-0 flex h-16 items-center justify-between px-4">
          <span className="font-display text-[17px] font-semibold">Menu</span>
          <button type="button" className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-white hover:bg-white/20" aria-label="Close menu" onClick={() => setOpen(false)}>
            <X aria-hidden size={20} strokeWidth={1.75} />
          </button>
        </div>
        <nav className="flex flex-col gap-0.5 overflow-y-auto p-3">
          {items.map((n) => (
            <NavLink key={n.href} item={n} variant="side" onNavigate={() => setOpen(false)} />
          ))}
          <NavLink item={{ href: "/profile", label: "Profile", icon: "user" }} variant="side" onNavigate={() => setOpen(false)} />
        </nav>
      </div>
    </div>
  );
}

export function LogoutButton({ onBrand = false }: { onBrand?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      type="button"
      className={`flex h-10 items-center gap-2 rounded-full px-2.5 text-sm font-semibold transition-colors disabled:opacity-55 lg:px-3.5 ${onBrand ? "bg-surface text-white hover:bg-white/20" : "text-secondary hover:bg-raised hover:text-foreground"}`}
      loading={busy}
      aria-label="Sign out"
      onClick={async () => {
        setBusy(true);
        try {
          await api("/api/v1/auth/logout", { method: "POST" });
        } finally {
          router.push("/login");
          router.refresh();
        }
      }}
    >
      <LogOut aria-hidden size={18} strokeWidth={1.75} />
      <span className="hidden lg:inline">Sign out</span>
    </Button>
  );
}

/** Registers the service worker so the app is installable as a PWA. */
export function PwaRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}

const IDLE_MS = 2 * 60_000;

/**
 * Keeps open pages current. While the tab is visible, and straight away when the user comes back to
 * it, asks whether anything changed for this user (one small query) and re-fetches the page's data only
 * then. `stamp` is the answer that belongs to the data on screen. Waits while a field has focus or a
 * form holds unsaved text, and asks a quarter as often once nobody has touched the page for a while.
 */
export function LiveRefresh({ stamp, seconds = 15 }: { stamp: string; seconds?: number }) {
  const router = useRouter();
  const shown = useRef(stamp);
  useEffect(() => {
    shown.current = stamp;
  }, [stamp]);
  useEffect(() => trackDrafts(), []);
  useEffect(() => {
    let used = Date.now();
    let ticks = 0;
    let asking = false;
    const busy = () => {
      const el = document.activeElement;
      return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement || hasDrafts();
    };
    const check = async () => {
      if (asking || document.visibilityState !== "visible" || busy()) return;
      asking = true;
      try {
        const res = await fetch("/api/v1/updates", { cache: "no-store", signal: AbortSignal.timeout(10_000) });
        // Logged out elsewhere: loading the page again leads to the log-in page.
        const latest = res.status === 401 ? null : res.ok ? ((await res.json()) as { data: { stamp: string } }).data.stamp : shown.current;
        if (latest !== shown.current && !busy()) router.refresh();
      } catch {
        /* offline or slow: ask again next time */
      } finally {
        asking = false;
      }
    };
    const tick = () => {
      if (Date.now() - used < IDLE_MS || ++ticks % 4 === 0) void check();
    };
    const onUse = () => {
      used = Date.now();
    };
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      onUse();
      void check();
    };
    const id = window.setInterval(tick, seconds * 1000);
    document.addEventListener("visibilitychange", onVisible);
    document.addEventListener("pointerdown", onUse);
    document.addEventListener("keydown", onUse);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      document.removeEventListener("pointerdown", onUse);
      document.removeEventListener("keydown", onUse);
    };
  }, [router, seconds]);
  return null;
}
