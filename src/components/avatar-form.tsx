"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { Camera, Trash2 } from "lucide-react";
import { api } from "@/lib/client/api";
import { useAction } from "./account-forms";
import { Avatar } from "./avatar";
import { Button } from "@/components/button";

const ACCEPT = "image/jpeg,image/png,image/webp";

/** Phone photos are several MB; shrink before upload. Falls back to the original if the browser can't. */
async function shrink(file: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1024 / Math.min(bmp.width, bmp.height));
    if (scale === 1) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return (await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.9))) ?? file;
  } catch {
    return file;
  }
}

export function AvatarForm({ name, url }: { name: string; url: string | null }) {
  const router = useRouter();
  const { busy, run, messages } = useAction();
  const input = useRef<HTMLInputElement>(null);
  const pick = useRef<HTMLButtonElement>(null);

  function upload(file: File | undefined) {
    if (!file) return;
    void run(async () => {
      const body = new FormData();
      body.append("photo", await shrink(file), "photo.jpg");
      await api("/api/v1/auth/avatar", { method: "POST", body });
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2" aria-busy={busy}>
      <button
        type="button"
        className="relative rounded-full disabled:opacity-60"
        aria-label={url ? "Change profile photo" : "Add profile photo"}
        disabled={busy}
        onClick={() => pick.current?.click()}
      >
        <Avatar name={name} url={url} className="h-20 w-20 text-2xl font-display ring-2 ring-white/60" />
        <span aria-hidden className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-lime text-night ring-2 ring-forest">
          <Camera size={15} strokeWidth={2} />
        </span>
      </button>
      <div className="ml-2 flex flex-wrap gap-2">
        <Button ref={pick} type="button" className="btn-secondary btn-sm" loading={busy} onClick={() => input.current?.click()}>
          {url ? "Change photo" : "Add photo"}
        </Button>
        {url && (
          <Button type="button" className="btn-ghost btn-sm" loading={busy} onClick={() => run(async () => {
            await api("/api/v1/auth/avatar", { method: "DELETE" });
            router.refresh();
          })}>
            <Trash2 aria-hidden size={15} strokeWidth={1.75} />Remove
          </Button>
        )}
      </div>
      <input ref={input} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} aria-hidden data-testid="avatar-input" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
      <div className="w-full empty:hidden">{messages}</div>
    </div>
  );
}
