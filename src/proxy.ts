import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/session";

// Runs before routes (Next.js 16 "proxy", formerly middleware).
// 1. CSRF defence: state-changing /api requests must come from this origin.
// 2. Portal pages redirect to /login (or the user's own portal) early.
// 3. A sign-in style form that arrives as a plain page POST means the page's scripts did not run: say so.
// The authoritative permission checks still happen in every API route and page (never trust this layer alone).

const PORTALS: { prefix: string; role: string }[] = [
  { prefix: "/admin", role: "ADMIN" },
  { prefix: "/worker", role: "WORKER" },
  { prefix: "/citizen", role: "CITIZEN" },
];
const AUTH_PAGES = ["/login", "/register", "/forgot-password", "/reset-password"];
const home = (role: string) => (role === "ADMIN" ? "/admin" : role === "WORKER" ? "/worker" : "/citizen");

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.headers.get("origin");
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    // "null" is what sandboxed and data: pages send; it is never this site.
    if (origin && host && (!URL.canParse(origin) || new URL(origin).host !== host)) {
      return NextResponse.json({ ok: false, error: { message: "Cross-site request blocked.", code: "CSRF" } }, { status: 403 });
    }
    return NextResponse.next();
  }

  if (AUTH_PAGES.includes(pathname)) {
    if (req.method !== "POST") return NextResponse.next();
    // The forms send their data with a script. Without it the page would just reload and look broken.
    return NextResponse.redirect(new URL("/login?scripts=off", req.url), 303);
  }

  const portal = PORTALS.find((p) => pathname === p.prefix || pathname.startsWith(`${p.prefix}/`));
  const needsAuth = portal || pathname === "/notifications" || pathname === "/profile";
  if (!needsAuth) return NextResponse.next();

  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  // Notifications are a pop-up in the header now; old links land on the user's home screen.
  if (pathname === "/notifications") return NextResponse.redirect(new URL(home(session.role), req.url));
  if (portal && session.role !== portal.role) return NextResponse.redirect(new URL(home(session.role), req.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*", "/admin/:path*", "/worker/:path*", "/citizen/:path*", "/notifications", "/profile", "/login", "/register", "/forgot-password", "/reset-password"],
};
