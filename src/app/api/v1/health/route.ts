import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { readImage } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** "ok", or a word for what is wrong. Never a value from the settings, a name or a photo. */
async function state(work: () => Promise<string>): Promise<string> {
  try {
    return await work();
  } catch (e) {
    const reason = e instanceof AppError ? (e.details as { reason?: string } | undefined)?.reason ?? e.code : undefined;
    return reason ?? "failed";
  }
}

let last: { at: number; body: { database: string; photos: string } } | null = null;

// GET /api/v1/health — for whoever looks after the site: can it reach the database, and can it read the
// newest photo? The jobs in vercel.json and scripts/keep-awake.ps1 also call it, so that Supabase sees the
// database being used and does not pause the free project. Open to everyone, so it says little and asks the services at most once every 30 seconds.
export async function GET() {
  if (!last || Date.now() - last.at > 30_000) {
    let key: string | undefined;
    const database = await state(async () => {
      key = (await prisma.reportImage.findFirst({ orderBy: { id: "desc" }, select: { fileKey: true } }))?.fileKey;
      return "ok";
    });
    const photos = key ? await state(async () => ((await readImage(key!)) ? "ok" : "newest-photo-missing")) : database === "ok" ? "no-photos-yet" : "not-checked";
    last = { at: Date.now(), body: { database, photos } };
  }
  const healthy = last.body.database === "ok" && ["ok", "no-photos-yet"].includes(last.body.photos);
  return NextResponse.json({ ok: healthy, data: last.body }, { status: healthy ? 200 : 503, headers: { "cache-control": "no-store" } });
}
