/** Values copied unchanged from .env.example or Supabase's page. The example secret is public, so it must never sign sessions. */
const PLACEHOLDER = /PROJECT_REF|:PASSWORD@|REGION\.pooler|\[YOUR-PASSWORD\]|change-me/i;

/**
 * The database address, forgiving the usual slips when it is pasted into a host's settings: quotes or
 * spaces around it, and characters such as # / @ typed plainly in the password. A correct address is unchanged.
 */
export function databaseUrl(raw = process.env.DATABASE_URL ?? ""): string {
  const url = raw.trim().replace(/^(["'])(.*)\1$/, "$2").trim();
  const parts = /^(postgres(?:ql)?:\/\/[^:/@]+:)(.*)(@[^@]+)$/.exec(url);
  if (!parts) return url;
  const password = parts[2].replace(/%(?![0-9a-f]{2})/gi, "%25").replace(/[#/?@:[\]\s]/g, encodeURIComponent);
  return parts[1] + password + parts[3];
}

/** A number from the settings. Anything that is not a positive number ("8mb", 0, -1, empty) counts as not set. */
export function positiveNumber(raw: string | undefined, fallback: number, max = Number.MAX_SAFE_INTEGER): number {
  const n = Number(raw?.trim() || NaN);
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : fallback;
}

/** Largest photo the server accepts, in megabytes. */
export const maxUploadMb = () => Math.max(1, positiveNumber(process.env.MAX_UPLOAD_MB, 8, 100));

/** Settings the server cannot work without. They come from .env here and from the project settings on a host. */
export function missingSettings(env: Record<string, string | undefined> = process.env): string[] {
  const missing: string[] = [];
  const url = databaseUrl(env.DATABASE_URL ?? "");
  const secret = env.SESSION_SECRET ?? "";
  if (!/^postgres(ql)?:\/\//.test(url) || PLACEHOLDER.test(url)) missing.push("DATABASE_URL");
  if (secret.length < 32 || PLACEHOLDER.test(secret)) missing.push("SESSION_SECRET");
  return missing;
}

/** What is wrong with the database connection, in one word that gives away no address or password. */
export function databaseProblem(message: string, url = databaseUrl()): string {
  if (/could not locate the query engine/i.test(message)) return "engine-missing";
  if (/connection string|database string is invalid|invalid port/i.test(message)) return "address-malformed";
  if (/tenant/i.test(message)) return "project-or-region-wrong";
  // Supabase's direct address answers over IPv6 only, which hosts such as Vercel do not have.
  if (/@db\.[a-z0-9]+\.supabase\.co\b/.test(url)) return "direct-address-used";
  if (/credentials|authentication|password/i.test(message)) return "password-wrong";
  if (/reach database|server is running/i.test(message)) return "unreachable";
  return "unknown";
}
