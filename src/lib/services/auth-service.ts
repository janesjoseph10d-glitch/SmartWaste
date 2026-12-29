import "server-only";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { passwordStamp } from "@/lib/auth/current-user";
import { conflict, unauthorized, badRequest } from "@/lib/errors";
import type { Role } from "@/lib/constants";

// bcrypt (adaptive hash) with cost 12 — SRS §9.1.
const BCRYPT_COST = 12;
export const hashPassword = (pw: string) => bcrypt.hash(pw, BCRYPT_COST);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

// Used to keep timing similar whether or not the email exists.
let dummyHash: string | null = null;
const getDummyHash = () => (dummyHash ??= bcrypt.hashSync("not-a-real-password-0", BCRYPT_COST));

export async function registerCitizen(input: { name: string; email: string; phone?: string; password: string }) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw conflict("An account with this email already exists. Try logging in.");
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      phone: input.phone ?? null,
      passwordHash: await hashPassword(input.password),
      role: "CITIZEN",
    },
  });
  await audit(user.id, "auth.register", "user", user.id);
  return user;
}

export async function authenticate(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  const valid = await verifyPassword(password, user?.passwordHash ?? getDummyHash());
  if (!user || !valid) throw unauthorized("Incorrect email or password.");
  if (!user.isActive) throw unauthorized("This account has been deactivated. Contact the corporation office.");
  await audit(user.id, "auth.login", "user", user.id);
  return { id: user.id, name: user.name, role: user.role as Role, avatarKey: user.avatarKey, stamp: passwordStamp(user.passwordHash) };
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/**
 * Creates a single-use reset token (stored hashed, valid 30 min). Returns the raw token
 * for delivery, or null if the email is unknown (callers must respond identically).
 */
export async function createPasswordReset(email: string): Promise<string | null> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.isActive) return null;
  const token = randomBytes(32).toString("base64url");
  await prisma.passwordReset.create({
    data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 30 * 60_000) },
  });
  await audit(user.id, "auth.reset.request", "user", user.id);
  return token;
}

export async function resetPassword(token: string, newPassword: string) {
  const row = await prisma.passwordReset.findUnique({ where: { tokenHash: sha256(token) } });
  if (!row || row.usedAt || row.expiresAt < new Date()) throw badRequest("This reset link is invalid or has expired.");
  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction(async (tx) => {
    // Checked again while writing, so a link works once even if it is opened twice at the same moment.
    const claimed = await tx.passwordReset.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
    if (claimed.count !== 1) throw badRequest("This reset link is invalid or has expired.");
    await tx.user.update({ where: { id: row.userId }, data: { passwordHash } });
    // Older links for this account must not work after the password has changed.
    await tx.passwordReset.updateMany({ where: { userId: row.userId, usedAt: null }, data: { usedAt: new Date() } });
  });
  await audit(row.userId, "auth.reset.complete", "user", row.userId);
}

export async function changePassword(userId: number, current: string, next: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await verifyPassword(current, user.passwordHash))) throw badRequest("Current password is incorrect.", { currentPassword: "Incorrect password." });
  const passwordHash = await hashPassword(next);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  await audit(userId, "auth.password.change", "user", userId);
  return passwordStamp(passwordHash);
}
