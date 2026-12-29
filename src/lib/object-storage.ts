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

/** Scheme and host of a pasted address; people also paste it without https:// or with a path behind it. */
function siteOf(address: string | undefined): string | undefined {
  const text = address?.trim().replace(/^["']|["']$/g, "");
  if (!text) return undefined;
  const full = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  return URL.canParse(full) ? new URL(full).origin : undefined;
}

/** The bucket's settings, or null when Supabase Storage is not set up here. */
export function bucketConfig(env: Env = process.env): Bucket | null {
  const url = siteOf(env.SUPABASE_URL) ?? projectUrl(env);
  const key = env.SUPABASE_SERVICE_ROLE_KEY?.replace(/\s+/g, "").replace(/^(["'])(.*)\1$/, "$2");
  return url && key ? { url, key, name: env.SUPABASE_STORAGE_BUCKET?.trim() || "report-photos" } : null;
}

/** The database is on Supabase but the key to its photo storage is not here: photos exist that this copy cannot read. */
export function bucketKeyMissing(env: Env = process.env): boolean {
  return !env.SUPABASE_SERVICE_ROLE_KEY?.trim() && !!(env.SUPABASE_URL?.trim() || projectUrl(env));
}

const unavailable = (reason: string) => new AppError(503, "Photo storage cannot be reached right now. Please try again in a few minutes.", { reason }, "STORAGE_UNAVAILABLE");

async function call(b: Bucket, path: string, init: RequestInit = {}, timeoutMs = 20_000): Promise<Response> {
  // Anything else cannot be sent in a header. A key copied while the dashboard still hides it has dots in it.
  if (!/^[\x21-\x7e]+$/.test(b.key)) {
    console.error("[storage] SUPABASE_SERVICE_ROLE_KEY has characters no key has. Copy it again with the dashboard's copy button.");
    throw unavailable("key-malformed");
  }
  try {
    return await fetch(`${b.url}/storage/v1/${path}`, {
      ...init,
      headers: { apikey: b.key, authorization: `Bearer ${b.key}`, ...init.headers },
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    console.error("[storage] request failed:", e instanceof Error ? e.message : e);
    throw unavailable(e instanceof Error && e.name === "TimeoutError" ? "timeout" : "unreachable");
  }
}

/** Supabase answers 400 for most problems, with the real reason in the body. */
async function refuse(res: Response, doing: string): Promise<never> {
  const body = await res.text().catch(() => "");
  console.error(`[storage] ${doing} refused: HTTP ${res.status} ${body.slice(0, 200)}`);
  if (res.status === 401 || /"40[13]"|AccessDenied|api key|JWS|JWT|signature/i.test(body)) throw unavailable("key-refused");
  throw unavailable(/bucket not found/i.test(body) ? "bucket-missing" : `http-${res.status}`);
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
  // The "authenticated" address: the short one ignores a bad key and says that the bucket does not exist.
  const path = `object/authenticated/${encodeURIComponent(b.name)}/${encodeURIComponent(key)}`;
  const get = async () => {
    const res = await call(b, path, {}, 10_000);
    if (res.ok) {
      const bytes = await res.arrayBuffer().catch(() => null);
      if (!bytes) throw unavailable("interrupted");
      return Buffer.from(bytes);
    }
    if (/object not found|not_found|NoSuchKey/i.test(await res.clone().text())) return null;
    return refuse(res, "download");
  };
  try {
    return await get();
  } catch (e) {
    // Reading twice is harmless, and a hiccup is over in a moment. A refused key stays refused.
    if (e instanceof AppError && /^key-/.test((e.details as { reason: string }).reason)) throw e;
    await new Promise((r) => setTimeout(r, 300));
    return get();
  }
}

export async function deleteObject(b: Bucket, key: string): Promise<void> {
  const res = await call(b, objectPath(b, key), { method: "DELETE" });
  if (!res.ok && !/not.?found/i.test(await res.clone().text())) await refuse(res, "delete");
}
