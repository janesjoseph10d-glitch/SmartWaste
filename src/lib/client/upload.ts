"use client";

import { ApiError, toLogin } from "@/lib/client/api";

const STALL_MS = 60_000;

/**
 * Sends a form with photos. XHR rather than fetch, because it reports upload progress. It gives up when
 * nothing has moved for a minute: a time limit for the whole upload would cut off slow connections that work.
 */
export function postForm<T>(path: string, form: FormData, onProgress?: (percent: number) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let sent = false;
    let timer: ReturnType<typeof setTimeout>;
    const alive = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        xhr.abort();
        reject(new ApiError(0, sent
          ? "The server is taking too long to answer. It may have been saved, so check your list before sending it again."
          : "The upload stopped because the connection is too slow. Everything you entered is still here; please try again."));
      }, STALL_MS);
    };
    xhr.open("POST", path);
    xhr.upload.onprogress = (ev) => {
      alive();
      if (ev.lengthComputable) onProgress?.(Math.round((ev.loaded / ev.total) * 100));
    };
    xhr.upload.onload = () => {
      sent = true;
      alive();
    };
    xhr.onerror = () => {
      clearTimeout(timer);
      reject(new ApiError(0, "Upload failed — check your connection and try again. Everything you entered is still here."));
    };
    xhr.onload = () => {
      clearTimeout(timer);
      let body: { ok?: boolean; data?: T; error?: { message?: string; details?: unknown } } | null = null;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        /* non-JSON */
      }
      if (xhr.status >= 200 && xhr.status < 300 && body?.ok) return resolve(body.data as T);
      if (xhr.status === 401) toLogin();
      const d = body?.error?.details;
      reject(new ApiError(
        xhr.status,
        body?.error?.message ?? (xhr.status === 413 ? "The photos are too large to send. Use fewer or smaller photos." : `Upload failed (${xhr.status}).`),
        d && typeof d === "object" ? (d as Record<string, string>) : {},
      ));
    };
    alive();
    xhr.send(form);
  });
}
