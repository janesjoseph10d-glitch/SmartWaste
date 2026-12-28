import "server-only";
import { createHash } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import type { Role } from "@/lib/constants";
import { forbidden, unauthorized } from "@/lib/errors";
import { SESSION_COOKIE, verifySession } from "./session";

export type CurrentUser = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  wardId: number | null;
  avatarUrl: string | null;
};

export function avatarUrl(key: string | null) {
  return key ? `/api/v1/files/${key}` : null;
}

/** Short fingerprint of the stored password hash, kept in the session. */
export const passwordStamp = (passwordHash: string) => createHash("sha256").update(passwordHash).digest("base64url").slice(0, 16);

/** Reads the session cookie and loads the (active) user from the database, once per page (layout and page both ask). */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const jar = await cookies();
  const claims = await verifySession(jar.get(SESSION_COOKIE)?.value);
  if (!claims) return null;
  const user = await prisma.user.findUnique({
    where: { id: claims.uid },
    select: { id: true, name: true, email: true, phone: true, role: true, wardId: true, isActive: true, avatarKey: true, passwordHash: true },
  });
  if (!user || !user.isActive || passwordStamp(user.passwordHash) !== claims.stamp) return null;
  const { id, name, email, phone, wardId } = user;
  return { id, name, email, phone, wardId, role: user.role as Role, avatarUrl: avatarUrl(user.avatarKey) };
});

/** For API routes: throws 401/403 AppErrors. */
export async function requireUser(...roles: Role[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw unauthorized();
  if (roles.length && !roles.includes(user.role)) throw forbidden();
  return user;
}

/** For server-rendered pages: redirects instead of throwing. */
export async function requirePageUser(...roles: Role[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (roles.length && !roles.includes(user.role)) redirect(homeFor(user.role));
  return user;
}

export function homeFor(role: Role): string {
  return role === "ADMIN" ? "/admin" : role === "WORKER" ? "/worker" : "/citizen";
}
