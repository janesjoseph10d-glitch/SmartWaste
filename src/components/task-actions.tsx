"use client";

import { Camera, Check, ImagePlus, Play } from "lucide-react";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { CameraCapture, canUseLiveCamera } from "@/components/camera-capture";
import { FormMessage } from "@/components/form-message";
import { api, ApiError } from "@/lib/client/api";
import { Button } from "@/components/button";

const ACCEPT = "image/jpeg,image/png,image/webp";

/** Worker actions on one task: start (FR-13), add notes, complete with after-cleanup photo (FR-14). */
export function TaskActions({ taskId, taskStatus, maxUploadMb }: { taskId: number; taskStatus: string; maxUploadMb: number }) {
  const router = useRouter();
  // A transition stays pending until the router.push/refresh inside it has rendered, so loaders do too.
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [note, setNote] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const galRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  function run(fn: () => Promise<void>) {
    startTransition(() => attempt(fn));
  }
  async function attempt(fn: () => Promise<void>) {
    setError(null);
    setFields({});
    setSavedMsg(null);
    try {
      await fn();
    } catch (e) {
      if (e instanceof ApiError) {
        setError(e.message);
        setFields(e.fields);
      } else setError("Something went wrong. Please try again.");
    }
  }

  const [cameraOpen, setCameraOpen] = useState(false);
  const closeCamera = useCallback(() => setCameraOpen(false), []);
  function openCamera() {
    if (canUseLiveCamera()) setCameraOpen(true);
    else camRef.current?.click(); // plain-http link: use the phone's camera app
  }

  function pick(list: FileList | File[] | null) {
    const f = list?.[0];
    if (!f) return;
    if (!ACCEPT.split(",").includes(f.type)) return setFields({ photo: "Use a JPEG, PNG or WebP photo." });
    if (f.size > maxUploadMb * 1024 * 1024) return setFields({ photo: `Photo is larger than ${maxUploadMb} MB.` });
    setFields({});
    setPhoto({ file: f, url: URL.createObjectURL(f) });
  }

  const [tries, setTries] = useState(0); // a new message each time, even with the same words
  function complete(e: React.FormEvent) {
    e.preventDefault();
    setTries((n) => n + 1);
    const errs: Record<string, string> = {};
    if (!photo) errs.photo = "An after-cleanup photo is required.";
    if (note.trim().length < 3) errs.completionNote = "A completion note is required.";
    setFields(errs);
    if (Object.keys(errs).length) return setError("Please fix the highlighted fields.");
    setError(null);
    const fd = new FormData();
    fd.append("photo", photo!.file);
    fd.append("completionNote", note.trim());
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/v1/tasks/${taskId}/completion-evidence`);
    xhr.upload.onprogress = (ev) => ev.lengthComputable && setProgress(Math.round((ev.loaded / ev.total) * 100));
    xhr.onerror = () => {
      setProgress(null);
      setError("Upload failed — check your connection and try again. Your photo and note are kept.");
    };
    xhr.onload = () => {
      setProgress(null);
      let body: { ok?: boolean; error?: { message?: string; details?: unknown } } | null = null;
      try { body = JSON.parse(xhr.responseText); } catch { /* ignore */ }
      if (xhr.status >= 200 && xhr.status < 300 && body?.ok) {
        startTransition(() => router.refresh());
        return;
      }
      setError(body?.error?.message ?? `Upload failed (${xhr.status}).`);
      const d = body?.error?.details;
      if (d && typeof d === "object") setFields(d as Record<string, string>);
    };
    setProgress(0);
    xhr.send(fd);
  }

  if (taskStatus === "COMPLETED" || taskStatus === "CANCELLED" || taskStatus === "REASSIGNED") return null;
  const uploading = progress !== null;

  return (
    <div className="space-y-(--gap)">
      {error && <FormMessage key={tries} kind="error">{error}</FormMessage>}

      {taskStatus === "ASSIGNED" && (
        <section className="card pad">
          <h2 className="section-title">Start work</h2>
          <p className="hint">Mark the task as started when you reach the location.</p>
          <Button className="btn-primary mt-4 w-full sm:w-auto" loading={busy} onClick={() => run(async () => {
            await api(`/api/v1/tasks/${taskId}/status`, { method: "PATCH", json: { status: "IN_PROGRESS" } });
            router.refresh();
          })}>
            <Play aria-hidden size={16} strokeWidth={1.75} />Start task
          </Button>
        </section>
      )}

      {taskStatus === "IN_PROGRESS" && (
        <form noValidate onSubmit={complete} className="card pad space-y-4">
          <h2 className="section-title">Complete with after-cleanup photo</h2>
          <div>
            {photo ? (
              <div className="relative inline-block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt="After-cleanup photo preview" className="h-40 rounded-lg border border-border object-cover" />
                <button type="button" className="btn-secondary btn-sm mt-2 block" onClick={() => setPhoto(null)} disabled={uploading}>Replace photo</button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-primary" onClick={openCamera}><Camera aria-hidden size={16} strokeWidth={1.75} />Take photo</button>
                <button type="button" className="btn-mint" onClick={() => galRef.current?.click()}><ImagePlus aria-hidden size={16} strokeWidth={1.75} />Choose from gallery</button>
              </div>
            )}
            <input ref={camRef} type="file" accept={ACCEPT} capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
            <input ref={galRef} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
            <CameraCapture open={cameraOpen} max={1} onCapture={(f) => pick([f])} onClose={closeCamera} onFallback={() => camRef.current?.click()} />
            {fields.photo && <p className="field-error" role="alert">{fields.photo}</p>}
          </div>
          <div>
            <label htmlFor="completionNote" className="label">Completion note <span className="text-danger">*</span></label>
            <textarea id="completionNote" rows={2} maxLength={500} className="input" value={note} onChange={(e) => setNote(e.target.value)} aria-invalid={!!fields.completionNote} placeholder="e.g. Cleared 6 bags, area swept" />
            {fields.completionNote && <p className="field-error">{fields.completionNote}</p>}
          </div>
          {uploading && (
            <div role="status" aria-live="polite">
              <div className="flex justify-between text-sm"><span>Uploading…</span><span className="font-mono">{progress}%</span></div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-raised" aria-hidden>
                <div className="h-full bg-brand-fill transition-[width] duration-200" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}
          <Button type="submit" className="btn-primary w-full sm:w-auto" loading={uploading || busy}><Check aria-hidden size={16} strokeWidth={1.75} />Mark completed</Button>
        </form>
      )}

      <section className="card pad">
        <h2 className="section-title">Add work note</h2>
        <form noValidate className="mt-3 flex flex-col gap-3 sm:flex-row" onSubmit={(e) => {
          e.preventDefault();
          if (!notes.trim()) return setFields({ workNotes: "Write a note first." });
          run(async () => {
            await api(`/api/v1/tasks/${taskId}/notes`, { method: "POST", json: { workNotes: notes.trim() } });
            setNotes("");
            setSavedMsg("Note saved.");
            router.refresh();
          });
        }}>
          <label htmlFor="workNotes" className="sr-only">Work note</label>
          <input id="workNotes" className="input" maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Needs a truck" aria-invalid={!!fields.workNotes} />
          <Button className="btn-secondary shrink-0" loading={busy}>Save note</Button>
        </form>
        {fields.workNotes && <p className="field-error">{fields.workNotes}</p>}
        {savedMsg && <p className="hint text-brand" role="status">{savedMsg}</p>}
      </section>
    </div>
  );
}
