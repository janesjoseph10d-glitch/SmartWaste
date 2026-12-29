import { databaseUrl } from "@/lib/config";
import { AppError } from "@/lib/errors";

// Private bucket in Supabase Storage, reached over its REST API with the secret key. The bucket is
// never public: the browser only sees photos through /api/v1/files/[key], after an access check.

export type Bucket = { url: string; key: string; name: string };
type Env = Record<string, string | undefined>;

/** Address of the Supabase project the database is in: its name is part of the database address. */
function projectUrl(env: Env): string | undefined {
  try {
    const { username, hostname } = new URL(databaseUrl(env.DATABASE_URL ?? ""));
    const ref = hostname.endsWith(".pooler.supabase.com") ? /^postgres\.([a-z0-9]+)$/.exec(username)?.[1] : /^db\.([a-z0-9]+)\.supabase\.co$/.exec(hostname)?.[1];
    return ref && `https://${ref}.supabase.co`;
  } catch {
    return undefined;
  }
}

/** The bucket's settings, or null when Supabase Storage is not set up here. */
export function bucketConfig(env: Env = process.env): Bucket | null {
  const url = env.SUPABASE_URL?.trim().replace(/\/+$/, "") || projectUrl(env);
  const key = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  return url && key ? { url, key, name: env.SUPABASE_STORAGE_BUCKET?.trim() || "report-photos" } : null;
}

/** The database is on Supabase but the key to its photo storage is not here: photos exist that this copy cannot read. */
export function bucketKeyMissing(env: Env = process.env): boolean {
  return !env.SUPABASE_SERVICE_ROLE_KEY?.trim() && !!(env.SUPABASE_URL?.trim() || projectUrl(env));
}

const unavailable = () => new AppError(503, "Photo storage cannot be reached right now. Please try again in a few minutes.", undefined, "STORAGE_UNAVAILABLE");

async function call(b: Bucket, path: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(`${b.url}/storage/v1/${path}`, {
      ...init,
      headers: { apikey: b.key, authorization: `Bearer ${b.key}`, ...init.headers },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch (e) {
    console.error("[storage] request failed:", e instanceof Error ? e.message : e);
    throw unavailable();
  }
}

/** Supabase answers 400 or 404 for something that is not there, with the reason in the body. */
async function refuse(res: Response, doing: string): Promise<never> {
  console.error(`[storage] ${doing} refused: HTTP ${res.status} ${(await res.text().catch(() => "")).slice(0, 200)}`);
  throw unavailable();
}

const objectPath = (b: Bucket, key: string) => `object/${encodeURIComponent(b.name)}/${encodeURIComponent(key)}`;

export async function putObject(b: Bucket, key: string, data: Buffer, contentType: string): Promise<void> {
  const put = () => call(b, objectPath(b, key), { method: "POST", headers: { "content-type": contentType, "x-upsert": "false" }, body: new Uint8Array(data) });
  let res = await put();
  if (!res.ok && /bucket not found/i.test(await res.clone().text())) {
    // First photo ever: make the private bucket. Another request may be doing the same, so only the retry counts.
    await call(b, "bucket", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: b.name, name: b.name, public: false }) });
    res = await put();
  }
  if (!res.ok) await refuse(res, "upload");
}

/** The stored bytes, or null when there is no such object. */
export async function getObject(b: Bucket, key: string): Promise<Buffer | null> {
  const res = await call(b, objectPath(b, key));
  if (res.ok) return Buffer.from(await res.arrayBuffer());
  if (/not.?found/i.test(await res.clone().text())) return null;
  return refuse(res, "download");
}

export async function deleteObject(b: Bucket, key: string): Promise<void> {
  const res = await call(b, objectPath(b, key), { method: "DELETE" });
  if (!res.ok && !/not.?found/i.test(await res.clone().text())) await refuse(res, "delete");
}
