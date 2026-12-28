import { SignJWT, jwtVerify } from "jose";
import { missingSettings, positiveNumber } from "@/lib/config";
import type { Role } from "@/lib/constants";

// Session = signed JWT in a Secure, HttpOnly, SameSite=Lax cookie.
// The user row is re-loaded on every protected request (see getCurrentUser), so
// deactivating an account or changing its password revokes access immediately.

export const SESSION_COOKIE = "sww_session";

/** `stamp` identifies the password the session was opened with, so changing it ends the other sessions. */
export type SessionClaims = { uid: number; role: Role; name: string; stamp: string };

function secretKey() {
  const s = process.env.SESSION_SECRET;
  if (!s || missingSettings().includes("SESSION_SECRET")) throw new Error("SESSION_SECRET must be set (32+ random characters, not the example).");
  return new TextEncoder().encode(s);
}

export function sessionTtlSeconds() {
  return Math.round(Math.max(1, positiveNumber(process.env.SESSION_TTL_HOURS, 8, 24 * 7)) * 3600);
}

export async function signSession(claims: SessionClaims): Promise<string> {
  return new SignJWT({ role: claims.role, name: claims.name, stamp: claims.stamp })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(claims.uid))
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + sessionTtlSeconds())
    .sign(secretKey());
}

export async function verifySession(token: string | undefined): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    const uid = Number(payload.sub);
    if (!Number.isInteger(uid)) return null;
    return { uid, role: payload.role as Role, name: String(payload.name ?? ""), stamp: String(payload.stamp ?? "") };
  } catch {
    return null;
  }
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: sessionTtlSeconds(),
  };
}
