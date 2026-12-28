// Phone photos are 3–12 MB, but the host refuses requests over about 4.5 MB in total. The server keeps
// at most 1920 pixels anyway, so photos are shrunk to that here before they are sent.

export const PHOTO_ACCEPT = "image/jpeg,image/png,image/webp";
const REQUEST_BYTES = 4_000_000; // under the host's limit, with room for the other fields
const MAX_SIDE = 1920;
const MIN_SIDE = 200; // the server refuses anything smaller

/** Some Android galleries hand over photos without a type; the name decides then, and the server checks the content. */
export function isPhoto(file: { type: string; name: string }): boolean {
  if (file.type) return PHOTO_ACCEPT.split(",").includes(file.type);
  const ext = /\.([a-z0-9]+)$/i.exec(file.name)?.[1];
  return !ext || /^(jpe?g|png|webp)$/i.test(ext);
}

/** Largest size each of `count` photos may have when they are sent together. */
export const photoBudget = (count: number, maxUploadMb: number) => Math.floor(Math.min(maxUploadMb * 1024 * 1024, REQUEST_BYTES / Math.max(1, count)));

/** Size after shrinking to `max` on the long side. Never enlarges, and keeps the short side above the server's minimum. */
export function fitWithin(width: number, height: number, max: number) {
  const scale = Math.min(1, Math.max(max / Math.max(width, height), MIN_SIDE / Math.min(width, height)));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** A JPEG of at most `maxBytes`. Gives back the original when it is small already or the browser cannot read it. */
export async function shrinkPhoto(file: File, maxBytes: number): Promise<File> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  try {
    if (file.size <= maxBytes && Math.max(bmp.width, bmp.height) <= MAX_SIDE) return file;
    let best: Blob | null = null;
    for (const [side, quality] of [[MAX_SIDE, 0.85], [MAX_SIDE, 0.7], [1440, 0.7], [1080, 0.6]]) {
      const { width, height } = fitWithin(bmp.width, bmp.height, side);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) break;
      ctx.fillStyle = "#ffffff"; // JPEG has no transparency
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(bmp, 0, 0, width, height);
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
      if (blob) best = blob;
      if (blob && blob.size <= maxBytes) break;
    }
    return best && best.size < file.size ? new File([best], file.name.replace(/\.[a-z0-9]+$/i, "") + ".jpg", { type: "image/jpeg" }) : file;
  } finally {
    bmp.close();
  }
}
