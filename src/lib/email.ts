import "server-only";
import nodemailer from "nodemailer";
import { positiveNumber } from "@/lib/config";

type Env = Record<string, string | undefined>;

/**
 * How reset links are delivered. The console is for development only: a link in a production log would
 * let anyone who can read the log take over the account.
 */
export function resetDelivery(env: Env = process.env): "email" | "console" | "none" {
  const smtp = !!(env.SMTP_HOST?.trim() && (env.SMTP_FROM?.trim() || env.SMTP_USER?.trim()));
  if (env.NODE_ENV === "production") return smtp ? "email" : "none";
  return smtp && env.RESET_LINK_DELIVERY !== "console" ? "email" : "console";
}

/** Address of this site for links in emails. Never taken from the request, which the sender controls. */
export function appBaseUrl(env: Env = process.env): string {
  const host = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return (env.APP_BASE_URL?.trim() || (host ? `https://${host}` : "http://localhost:3000")).replace(/\/+$/, "");
}

export async function sendResetLink(to: string, link: string): Promise<void> {
  const env = process.env;
  const port = positiveNumber(env.SMTP_PORT, 587, 65_535);
  const user = env.SMTP_USER?.trim();
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST?.trim(),
    port,
    secure: port === 465,
    requireTLS: port !== 465 && env.NODE_ENV === "production", // the link must not travel unencrypted
    ...(user ? { auth: { user, pass: env.SMTP_PASSWORD ?? "" } } : {}),
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  await transport.sendMail({
    from: env.SMTP_FROM?.trim() || user,
    to,
    subject: "Reset your Smart Waste Watch password",
    text: `Someone asked to reset the password for this Smart Waste Watch account.\n\nSet a new password (the link works once, for 30 minutes):\n${link}\n\nIf it was not you, ignore this email. Your password has not changed.`,
    html: `<p>Someone asked to reset the password for this Smart Waste Watch account.</p><p><a href="${link}">Set a new password</a> (the link works once, for 30 minutes).</p><p>If it was not you, ignore this email. Your password has not changed.</p>`,
  });
}
