/** Settings the server cannot work without. They come from .env here and from the project settings on a host. */
export function missingSettings(env: Record<string, string | undefined> = process.env): string[] {
  const missing: string[] = [];
  if (!/^postgres(ql)?:\/\//.test(env.DATABASE_URL ?? "")) missing.push("DATABASE_URL");
  if ((env.SESSION_SECRET ?? "").length < 32) missing.push("SESSION_SECRET");
  return missing;
}
