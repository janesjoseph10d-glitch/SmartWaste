import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { maxUploadMb } from "@/lib/config";
import { AppError, badRequest } from "@/lib/errors";
import { bucketConfig, bucketKeyMissing, deleteObject, getObject, putObject } from "@/lib/object-storage";

// Private image storage (SRS §9.2). Photos live in a private Supabase Storage bucket and are only
// served through /api/v1/files/[key] after an authorisation check. Without the bucket's settings they
// go to a folder on this computer (development); hosts such as Vercel wipe that folder, so there
// uploads are refused until the bucket is set up.

const MIN_DIM = 200;
const MAX_DIM = 10_000;

export function storageRoot() {
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.STORAGE_DIR ?? "storage/uploads");
}

export function maxUploadBytes() {
  return maxUploadMb() * 1024 * 1024;
}

/** The bucket, or null for the local folder. */
function bucket() {
  const b = bucketConfig();
  if (!b && process.env.VERCEL) {
    console.error("[storage] SUPABASE_SERVICE_ROLE_KEY is not set, so photos cannot be stored.");
    throw new AppError(503, "Photo uploads are not set up on this site yet. Please try again later.", undefined, "NOT_CONFIGURED");
  }
  return b;
}

/** Detects the real image type from the file signature ("magic bytes"), ignoring the client-supplied type. */
export function sniffImageType(buf: Buffer): "image/jpeg" | "image/png" | "image/webp" | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return "image/png";
  if (buf.length >= 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP")
    return "image/webp";
  return null;
}

export type StoredImage = { fileKey: string; mimeType: string; width: number; height: number; sizeBytes: number };

/**
 * Validates an uploaded image (signature, size, dimensions), re-encodes it as JPEG
 * (auto-rotated, EXIF/GPS metadata stripped) and stores it under a server-generated name.
 * With `square`, the image is cropped around its centre to that many pixels (profile pictures).
 */
export async function storeImage(file: File, label = "Photo", { square }: { square?: number } = {}): Promise<StoredImage> {
  const remote = bucket();
  if (!remote && bucketKeyMissing()) {
    // The report would go to the online database and its photo to this computer: broken for everyone else.
    console.error("[storage] the database is online but SUPABASE_SERVICE_ROLE_KEY is not set in .env, so the photo was not accepted.");
    throw new AppError(503, "Photos cannot be saved here: this copy of the site is not connected to online storage. Please use the live site.", undefined, "NOT_CONFIGURED");
  }
  if (!(file instanceof File) || file.size === 0) throw badRequest(`${label} is required.`);
  if (file.size > maxUploadBytes())
    throw badRequest(`${label} is too large. Maximum size is ${maxUploadMb()} MB.`);

  const buf = Buffer.from(await file.arrayBuffer());
  const sniffed = sniffImageType(buf);
  if (!sniffed) throw badRequest(`${label} must be a JPEG, PNG or WebP image.`);

  let meta: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;
  try {
    meta = await sharp(buf).metadata();
  } catch {
    throw badRequest(`${label} could not be read as an image.`);
  }
  const w = meta.width ?? 0;
  const h = meta.height ?? 0;
  if (w < MIN_DIM || h < MIN_DIM) throw badRequest(`${label} is too small (minimum ${MIN_DIM}×${MIN_DIM} pixels).`);
  if (w > MAX_DIM || h > MAX_DIM) throw badRequest(`${label} dimensions are too large.`);

  // Re-encoding drops EXIF (including GPS tags) because withMetadata() is not called.
  // A photo cut off during transfer has a valid header, so it only fails here.
  const out = await sharp(buf).rotate()
    .resize(square ? { width: square, height: square, fit: "cover" } : { width: 1920, height: 1920, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer({ resolveWithObject: true })
    .catch(() => {
      throw badRequest(`${label} is damaged or incomplete. Choose it again or take a new one.`);
    });

  const fileKey = `${Date.now().toString(36)}-${randomBytes(16).toString("hex")}.jpg`;
  if (remote) await putObject(remote, fileKey, out.data, "image/jpeg");
  else {
    await mkdir(storageRoot(), { recursive: true });
    await writeFile(path.join(storageRoot(), fileKey), out.data, { flag: "wx" });
  }
  return { fileKey, mimeType: "image/jpeg", width: out.info.width, height: out.info.height, sizeBytes: out.data.length };
}

export const isFileKey = (key: string) => /^[a-z0-9]+-[a-f0-9]{32}\.jpg$/.test(key);

function safePath(fileKey: string) {
  if (!isFileKey(fileKey)) throw badRequest("Invalid file key.");
  return path.join(storageRoot(), fileKey);
}

/** The photo, or null when it is not in storage. */
export async function readImage(fileKey: string): Promise<Buffer | null> {
  const file = safePath(fileKey);
  const remote = bucket();
  if (remote) return getObject(remote, fileKey);
  const data = await readFile(file).catch(() => null);
  if (!data && bucketKeyMissing()) {
    console.error("[storage] this photo is not in STORAGE_DIR. It is probably in Supabase Storage: set SUPABASE_SERVICE_ROLE_KEY in .env and restart.");
    throw new AppError(503, "This photo is in online storage, which this copy of the site is not connected to.", undefined, "NOT_CONFIGURED");
  }
  return data;
}

export async function deleteImage(fileKey: string) {
  try {
    const file = safePath(fileKey);
    const remote = bucket();
    await (remote ? deleteObject(remote, fileKey) : unlink(file));
  } catch {
    /* already gone, or storage is unreachable: a leftover file is harmless */
  }
}
