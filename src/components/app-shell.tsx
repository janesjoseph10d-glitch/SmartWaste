import Link from "next/link";
import type { ReactNode } from "react";
import type { CurrentUser } from "@/lib/auth/current-user";
import { unreadCount } from "@/lib/services/notification-service";
import { Avatar } from "./avatar";
import { Canvas } from "./canopy";
import { NotificationBell } from "./notification-bell";
import { AdminMenu, LiveRefresh, LogoutButton, NavLink, PageEnter, PwaRegister, TabBar, type NavItem } from "./shell-client";

const NAV: Record<string, NavItem[]> = {
  CITIZEN: [
    { href: "/citizen", label: "Home", icon: "home", exact: true },
    { href: "/citizen/reports/new", label: "Report waste", icon: "recycle" },
    { href: "/citizen/reports", label: "My reports", icon: "list", exact: true },
    { href: "/profile", label: "Profile", icon: "user" },
  ],
  WORKER: [
    { href: "/worker", label: "My tasks", icon: "tasks", exact: true },
    { href: "/profile", label: "Profile", icon: "user" },
  ],
  ADMIN: [
    { href: "/admin", label: "Overview", icon: "overview", exact: true },
    { href: "/admin/reports", label: "Reports", icon: "list" },
    { href: "/admin/map", label: "Map & hotspots", short: "Map", icon: "map" },
    { href: "/admin/analytics", label: "Ward analytics", short: "Analytics", icon: "chart" },
    { href: "/admin/users", label: "Workers & users", icon: "users" },
    { href: "/admin/wards", label: "Wards & categories", icon: "layers" },
    { href: "/admin/audit", label: "Audit log", icon: "audit" },
    { href: "/admin/settings", label: "Configuration", icon: "settings" },
  ],
};

export function Logo({ compact = false, onBrand = false, tight = false }: { compact?: boolean; onBrand?: boolean; tight?: boolean }) {
  return (
    <Link href="/" className={`flex items-center gap-2 rounded-lg ${onBrand ? "text-white" : "text-foreground"}`}>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${onBrand ? "bg-white shadow-sm" : ""}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" width={onBrand ? 34 : 38} height={onBrand ? 34 : 38} className="shrink-0" />
      </span>
      <span className="leading-tight">
        <span className={`block font-display font-bold ${tight ? "max-w-[7rem] text-[14px] leading-[17px] sm:max-w-none sm:whitespace-nowrap sm:text-[16px]" : "whitespace-nowrap text-[16px]"}`}>Smart Waste Watch</span>
        {!compact && <span className={`hidden text-xs sm:block ${onBrand ? "text-mint" : "text-muted"}`}>Kochi Corporation</span>}
      </span>
    </Link>
  );
}

/**
 * Header pinned to the top of the screen. Fixed rather than sticky: a sticky bar comes down with the page
 * when it is pulled past its top. The outer box keeps its place in the page; `height` is that of the content.
 */
export function TopBar({ height, children }: { height: string; children: ReactNode }) {
  return (
    <div className={`${height} box-content shrink-0 pt-[env(safe-area-inset-top)]`}>
      <header className="brand-band fixed inset-x-0 top-0 z-40 pt-[env(safe-area-inset-top)]">{children}</header>
    </div>
  );
}

export async function AppShell({ user, children }: { user: CurrentUser; children: ReactNode }) {
  const unread = await unreadCount(user.id);
  const nav = NAV[user.role];
  const isAdmin = user.role === "ADMIN";
  const roleLabel = user.role === "ADMIN" ? "Corporation admin" : user.role === "WORKER" ? "Sanitation worker" : "Citizen";
  const firstName = user.name.split(/\s+/)[0] ?? user.name;

  const bell = <NotificationBell unread={unread} />;

  // Greeting with avatar, as in the reference design ("Hello, johndeo").
  const greeting = (
    <Link href="/profile" className="flex min-w-0 items-center gap-2 rounded-2xl pr-2 transition-opacity hover:opacity-90" aria-label={`${user.name}, ${roleLabel}. Open profile`}>
      <Avatar name={user.name} url={user.avatarUrl} />
      <span className="min-w-0 leading-tight">
        <span className="block text-xs text-mint">Hello,</span>
        <span className="block max-w-[11rem] truncate font-display text-[16px] font-bold text-white sm:max-w-[16rem]">{firstName}</span>
      </span>
    </Link>
  );

  if (isAdmin) {
    return (
      <div className="has-tabbar flex min-h-screen flex-col">
        <Canvas />
        <PwaRegister />
        <LiveRefresh />
        <TopBar height="h-16">
          <div className="flex h-16 items-center justify-between gap-3 px-4 lg:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <AdminMenu items={nav} />
              <Logo compact onBrand />
            </div>
            <div className="flex items-center gap-2">
              {bell}
              <span className="hidden lg:block">{greeting}</span>
              <LogoutButton onBrand />
            </div>
          </div>
        </TopBar>
        <div className="flex flex-1">
          <aside className="hidden w-64 shrink-0 border-r border-border bg-white/70 lg:block">
            <nav aria-label="Admin sections" className="sticky top-16 flex flex-col gap-1 p-3">
              <p className="px-3 pb-1 pt-2 text-xs font-bold text-muted">{roleLabel}</p>
              {nav.map((n) => (
                <NavLink key={n.href} item={n} variant="side" />
              ))}
            </nav>
          </aside>
          <main id="main" className="mx-auto w-full min-w-0 max-w-[1440px] flex-1 px-4 pb-6 pt-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
            <PageEnter>{children}</PageEnter>
          </main>
        </div>
        {/* Phones: the four busiest sections; the rest stay in the menu. */}
        <TabBar items={nav.slice(0, 4)} />
      </div>
    );
  }

  return (
    <div className="on-dark has-tabbar flex min-h-screen flex-col">
      <Canvas dark />
      <PwaRegister />
      <LiveRefresh />
      <TopBar height="h-[68px] sm:h-[72px]">
        <div className="mx-auto flex h-[68px] max-w-5xl items-center justify-between gap-3 px-4 sm:h-[72px]">
          {greeting}
          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {nav.map((n) => (
              <NavLink key={n.href} item={n} variant="onBrand" />
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {bell}
            <LogoutButton onBrand />
          </div>
        </div>
      </TopBar>
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 pb-6 pt-5 sm:py-8">
        <PageEnter>{children}</PageEnter>
      </main>
      <TabBar items={nav} />
    </div>
  );
}
