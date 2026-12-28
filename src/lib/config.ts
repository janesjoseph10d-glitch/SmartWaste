/** Values copied unchanged from .env.example or Supabase's page. The example secret is public, so it must never sign sessions. */
const PLACEHOLDER = /PROJECT_REF|:PASSWORD@|REGION\.pooler|\[YOUR-PASSWORD\]|change-me/i;

/** Settings the server cannot work without. They come from .env here and from the project settings on a host. */
export function missingSettings(env: Record<string, string | undefined> = process.env): string[] {
  const missing: string[] = [];
  const url = env.DATABASE_URL ?? "";
  const secret = env.SESSION_SECRET ?? "";
  if (!/^postgres(ql)?:\/\//.test(url) || PLACEHOLDER.test(url)) missing.push("DATABASE_URL");
  if (secret.length < 32 || PLACEHOLDER.test(secret)) missing.push("SESSION_SECRET");
  return missing;
}

/** What is wrong with the database connection, in one word that gives away no address or password. */
export function databaseProblem(message: string, url = process.env.DATABASE_URL ?? ""): string {
  if (/could not locate the query engine/i.test(message)) return "engine-missing";
  if (/connection string|database string is invalid|invalid port/i.test(message)) return "address-malformed";
  if (/tenant/i.test(message)) return "project-or-region-wrong";
  // Supabase's direct address answers over IPv6 only, which hosts such as Vercel do not have.
  if (/@db\.[a-z]+\.supabase\.co\b/.test(url)) return "direct-address-used";
  if (/credentials|authentication|password/i.test(message)) return "password-wrong";
  if (/reach database|server is running/i.test(message)) return "unreachable";
  return "unknown";
}
