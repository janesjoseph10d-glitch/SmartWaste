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
import { useDroplet } from "@/lib/client/droplet";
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
/** Soft tint over a menu link from the click until its page is ready. */
function PressTint() {
  return <span aria-hidden className={`pointer-events-none absolute inset-0 rounded-[inherit] bg-current transition-opacity duration-300 ${useLinkStatus().pending ? "opacity-10" : "opacity-0"}`} />;
}

/** Main links in the desktop header, with one droplet of glass that slides to the chosen one. */
export function GlassNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  const current = items.findIndex((i) => isActive(i, path));
  const [shown, tap] = useTappedIndex(current, path);
  const { track, drop } = useDroplet("header", shown);
  return (
    <nav aria-label="Main" className="hidden md:block">
      <div ref={track} className="glass-nav">
        <span ref={drop} aria-hidden className="glass-drop" />
        {items.map((item, i) => (
          <Link key={item.href} href={item.href} onNavigate={() => tap(i)} aria-current={i === current ? "page" : undefined}>
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

/** The admin sections, one below the other, with the same droplet. `name` tells the side bar and the phone menu apart. */
export function SideNav({ items, name, onNavigate }: { items: NavItem[]; name: string; onNavigate?: () => void }) {
  const path = usePathname();
  const current = items.findIndex((i) => isActive(i, path));
  const [shown, tap] = useTappedIndex(current, path);
  const { track, drop } = useDroplet(name, shown, "y");
  return (
    <div ref={track} className="glass-side">
      <span ref={drop} aria-hidden className="glass-drop" />
      {items.map((item, i) => {
        const Icon = ICONS[item.icon] ?? List;
        return (
          <Link key={item.href} href={item.href} onClick={onNavigate} onNavigate={() => tap(i)} aria-current={i === current ? "page" : undefined}>
            <PressTint />
            <Icon aria-hidden size={18} strokeWidth={2} className="shrink-0" />
            {item.label}
          </Link>
        );
      })}
    </div>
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

const PROFILE: NavItem = { href: "/profile", label: "Profile", icon: "user" };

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
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col glass-float overflow-hidden rounded-r-[16px] border-r border-border bg-(image:--card-bg) [backdrop-filter:var(--card-blur)] transition-transform duration-300 ease-out ${open ? "translate-x-0 shadow-[var(--shadow-float)]" : "-translate-x-full"}`}
      >
        <div className="brand-band relative z-0 flex h-16 items-center justify-between px-4">
          <span className="font-display text-[17px] font-semibold">Menu</span>
          <button type="button" className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-white hover:bg-white/20" aria-label="Close menu" onClick={() => setOpen(false)}>
            <X aria-hidden size={20} strokeWidth={1.75} />
          </button>
        </div>
        <nav className="overflow-y-auto p-3">
          <SideNav name="menu" items={[...items, PROFILE]} onNavigate={() => setOpen(false)} />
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
      className={`flex h-10 items-center gap-2 rounded-[10px] px-2.5 text-sm font-semibold transition-colors disabled:opacity-55 lg:px-3.5 ${onBrand ? "border border-border bg-surface text-white hover:bg-white/20" : "text-secondary hover:bg-raised hover:text-foreground"}`}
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
