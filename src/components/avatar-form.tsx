"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { Camera, Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/client/api";
import { isPhoto, PHOTO_ACCEPT, photoBudget, shrinkPhoto } from "@/lib/client/photos";
import { postForm } from "@/lib/client/upload";
import { useAction } from "./account-forms";
import { Avatar } from "./avatar";
import { Button } from "@/components/button";

export function AvatarForm({ name, url }: { name: string; url: string | null }) {
  const router = useRouter();
  const { busy, run, messages } = useAction();
  const input = useRef<HTMLInputElement>(null);
  const pick = useRef<HTMLButtonElement>(null);

  function upload(file: File | undefined) {
    if (!file) return;
    void run(async () => {
      if (!isPhoto(file)) throw new ApiError(400, "Use a JPEG, PNG or WebP photo.");
      const body = new FormData();
      body.append("photo", await shrinkPhoto(file, photoBudget(1, 2)), "photo.jpg");
      await postForm("/api/v1/auth/avatar", body);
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
      <input ref={input} type="file" accept={PHOTO_ACCEPT} className="sr-only" tabIndex={-1} aria-hidden data-testid="avatar-input" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
      <div className="w-full empty:hidden">{messages}</div>
    </div>
  );
}
