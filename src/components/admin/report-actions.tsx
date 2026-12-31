"use client";

import { RefreshCw, RotateCcw } from "lucide-react";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAction } from "@/components/account-forms";
import { api } from "@/lib/client/api";
import { AI_LABELS, SEVERITY_BANDS, SEVERITY_LABELS } from "@/lib/constants";
import { indiaDay } from "@/lib/dates";
import { Button } from "@/components/button";

type Opt = { id: number; name: string };

function Note({ id, label, required, error, rows = 2 }: { id: string; label: string; required?: boolean; error?: string; rows?: number }) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}{required && <span className="text-danger"> *</span>}</label>
      <textarea id={id} name={id} rows={rows} maxLength={500} className="input" aria-invalid={!!error} />
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

/** Marks a field as wrong and ties it to its message, so a screen reader reads the two together. */
const invalid = (id: string, error?: string) => ({ "aria-invalid": !!error, "aria-describedby": error ? `${id}-error` : undefined });
function FieldError({ id, error }: { id: string; error?: string }) {
  return error ? <p id={`${id}-error`} className="field-error">{error}</p> : null;
}

/** Review decision (FR-10): under review / approve / reject / duplicate. */
export function ReviewPanel({ reportId, allowed, priorities, currentPriority, reopening, suggestedDuplicate }: {
  reportId: number; allowed: string[]; priorities: string[]; currentPriority: string; /** The report was closed, so any change needs a reason. */ reopening: boolean; suggestedDuplicate?: string;
}) {
  const router = useRouter();
  const { busy, fields, run, messages } = useAction();
  const [decision, setDecision] = useState<string>(allowed.includes("APPROVED") ? "APPROVED" : allowed[0]);
  const LABEL: Record<string, string> = { UNDER_REVIEW: "Mark under review", APPROVED: "Approve", REJECTED: "Reject", DUPLICATE: "Mark duplicate" };
  const opts = ["UNDER_REVIEW", "APPROVED", "REJECTED", "DUPLICATE"].filter((d) => allowed.includes(d));
  if (!opts.length) return null;
  const toCitizen = decision === "REJECTED" || decision === "DUPLICATE";
  return (
    <form noValidate className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      run(async () => {
        await api(`/api/v1/reports/${reportId}/review`, {
          method: "POST",
          json: {
            decision,
            note: (fd.get("note") as string) || undefined,
            duplicateOfReference: (fd.get("duplicateOfReference") as string) || undefined,
            priority: (fd.get("priority") as string) || undefined,
          },
        });
        router.refresh();
      });
    }}>
      {messages}
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Decision">
        {opts.map((d) => (
          <label key={d} className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-semibold ${decision === d ? (d === "REJECTED" ? "border-danger bg-danger-soft text-danger" : "knob-on border-brand text-brand") : "knob border-transparent hover:brightness-125"}`}>
            <input type="radio" name="decision" value={d} checked={decision === d} onChange={() => setDecision(d)} className="sr-only" />
            {LABEL[d]}
          </label>
        ))}
      </div>
      {decision === "APPROVED" && (
        <div>
          <label htmlFor="priority" className="label">Priority</label>
          <select id="priority" name="priority" className="input" defaultValue={currentPriority}>
            {priorities.map((p) => <option key={p} value={p}>{p.charAt(0) + p.slice(1).toLowerCase().replace(/_/g, " ")}</option>)}
          </select>
        </div>
      )}
      {decision === "DUPLICATE" && (
        <div>
          <label htmlFor="duplicateOfReference" className="label">Original report reference<span className="text-danger"> *</span></label>
          <input id="duplicateOfReference" name="duplicateOfReference" className="input font-mono" defaultValue={suggestedDuplicate} placeholder="SWW-…" aria-invalid={!!fields.duplicateOfReference} />
          {fields.duplicateOfReference && <p className="field-error">{fields.duplicateOfReference}</p>}
        </div>
      )}
      <Note id="note" label={toCitizen ? "Reason (shown to the citizen)" : reopening ? "Reason" : "Note (optional)"} required={toCitizen || reopening} error={fields.note} />
      <Button className={decision === "REJECTED" ? "btn-danger" : "btn-primary"} loading={busy}>{LABEL[decision]}</Button>
    </form>
  );
}

/** Assign / reassign to a worker (FR-11, FR-22). */
export function AssignPanel({ reportId, workers, priorities, currentPriority, currentWorkerId }: {
  reportId: number; workers: { id: number; name: string; ward: string | null; open: number }[]; priorities: string[]; currentPriority: string; currentWorkerId?: number;
}) {
  const router = useRouter();
  const { busy, fields, run, messages } = useAction();
  if (!workers.length) return <p className="text-sm text-muted">No active workers. <Link href="/admin/users" className="text-brand underline">Add a worker</Link> first.</p>;
  return (
    <form noValidate className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      run(async () => {
        await api(`/api/v1/reports/${reportId}/assign`, {
          method: "POST",
          json: {
            workerId: Number(fd.get("workerId")) || 0,
            priority: fd.get("priority"),
            dueAt: (fd.get("dueAt") as string) || undefined,
            note: (fd.get("assignNote") as string) || undefined,
          },
        });
        router.refresh();
      });
    }}>
      {messages}
      <div>
        <label htmlFor="workerId" className="label">Worker</label>
        <select id="workerId" name="workerId" className="input" defaultValue={currentWorkerId ?? ""} aria-invalid={!!fields.workerId}>
          <option value="">Choose a worker…</option>
          {workers.map((w) => <option key={w.id} value={w.id}>{w.name}{w.ward ? ` · ${w.ward}` : ""} · {w.open} open</option>)}
        </select>
        {fields.workerId && <p className="field-error">{fields.workerId}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="a-priority" className="label">Priority</label>
          <select id="a-priority" name="priority" className="input" defaultValue={currentPriority}>
            {priorities.map((p) => <option key={p} value={p}>{p.charAt(0) + p.slice(1).toLowerCase().replace(/_/g, " ")}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="dueAt" className="label">Due date</label>
          <input id="dueAt" name="dueAt" type="date" min={indiaDay()} className="input" aria-invalid={!!fields.dueAt} />
          {fields.dueAt && <p className="field-error">{fields.dueAt}</p>}
        </div>
      </div>
      <Note id="assignNote" label="Instructions (optional)" />
      <Button className={currentWorkerId ? "btn-primary" : "btn-cta"} loading={busy}>{currentWorkerId ? "Reassign" : "Assign"}</Button>
    </form>
  );
}

export function ReopenPanel({ reportId }: { reportId: number }) {
  const router = useRouter();
  const { busy, fields, run, messages } = useAction();
  return (
    <form noValidate className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      run(async () => {
        await api(`/api/v1/reports/${reportId}/reopen`, { method: "POST", json: { note: fd.get("reopenNote") } });
        router.refresh();
      });
    }}>
      {messages}
      <p className="text-sm text-muted">Reopen if the cleanup was incomplete. History is kept and the report goes back for assignment.</p>
      <Note id="reopenNote" label="Reason" required error={fields.note} />
      <Button className="btn-secondary" loading={busy}><RotateCcw aria-hidden size={16} strokeWidth={1.75} />Reopen report</Button>
    </form>
  );
}

/** Edit ward / category / priority / landmark (FR-10 correction). */
export function EditFields({ reportId, wards, categories, priorities, value }: {
  reportId: number; wards: Opt[]; categories: Opt[]; priorities: string[];
  value: { wardId: number | null; categoryId: number | null; priority: string; addressText: string | null };
}) {
  const router = useRouter();
  const { busy, fields, run, messages } = useAction();
  return (
    <form noValidate className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const n = (k: string) => (fd.get(k) ? Number(fd.get(k)) : null);
      run(async () => {
        await api(`/api/v1/reports/${reportId}`, {
          method: "PATCH",
          json: { wardId: n("e-ward"), categoryId: n("e-cat"), priority: fd.get("e-priority"), addressText: (fd.get("e-address") as string) ?? "" },
        });
        router.refresh();
        return "Saved.";
      });
    }}>
      {messages}
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="e-ward" className="label">Ward</label>
          <select id="e-ward" name="e-ward" className="input" defaultValue={value.wardId ?? ""} {...invalid("e-ward", fields.wardId)}>
            <option value="">Unmapped</option>
            {wards.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
          <FieldError id="e-ward" error={fields.wardId} />
        </div>
        <div>
          <label htmlFor="e-cat" className="label">Category</label>
          <select id="e-cat" name="e-cat" className="input" defaultValue={value.categoryId ?? ""} {...invalid("e-cat", fields.categoryId)}>
            <option value="">Not sure</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <FieldError id="e-cat" error={fields.categoryId} />
        </div>
        <div>
          <label htmlFor="e-priority" className="label">Priority</label>
          <select id="e-priority" name="e-priority" className="input" defaultValue={value.priority} {...invalid("e-priority", fields.priority)}>
            {priorities.map((p) => <option key={p} value={p}>{p.charAt(0) + p.slice(1).toLowerCase().replace(/_/g, " ")}</option>)}
          </select>
          <FieldError id="e-priority" error={fields.priority} />
        </div>
      </div>
      <div>
        <label htmlFor="e-address" className="label">Landmark</label>
        <input id="e-address" name="e-address" className="input" maxLength={200} defaultValue={value.addressText ?? ""} {...invalid("e-address", fields.addressText)} />
        <FieldError id="e-address" error={fields.addressText} />
      </div>
      <Button className="btn-secondary" loading={busy}>Save changes</Button>
    </form>
  );
}

/** Human correction of AI output (AI-02, AI-08) and retry (AC-06). */
export function AiPanel({ reportId, correctedCategory, correctedQuantity, canRetry }: { reportId: number; correctedCategory: string | null; correctedQuantity: string | null; canRetry: boolean }) {
  const router = useRouter();
  const { busy, fields, run, messages } = useAction();
  return (
    <div className="space-y-4">
      {messages}
      <form noValidate className="flex flex-wrap items-end gap-2" onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        run(async () => {
          await api(`/api/v1/reports/${reportId}/ai`, {
            method: "PATCH",
            json: { correctedCategory: (fd.get("cc") as string) || undefined, correctedQuantity: (fd.get("cq") as string) || undefined },
          });
          router.refresh();
          return "Correction saved. The original prediction is kept.";
        });
      }}>
        <div>
          <label htmlFor="cc" className="label">Correct category</label>
          <select id="cc" name="cc" className="input" defaultValue={correctedCategory ?? ""} {...invalid("cc", fields.correctedCategory)}>
            <option value="">—</option>
            {AI_LABELS.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
          <FieldError id="cc" error={fields.correctedCategory} />
        </div>
        <div>
          <label htmlFor="cq" className="label">Correct size</label>
          <select id="cq" name="cq" className="input" defaultValue={correctedQuantity ?? ""} {...invalid("cq", fields.correctedQuantity)}>
            <option value="">—</option>
            {SEVERITY_BANDS.map((s) => <option key={s} value={s}>{SEVERITY_LABELS[s].split(" (")[0]}</option>)}
          </select>
          <FieldError id="cq" error={fields.correctedQuantity} />
        </div>
        <Button className="btn-secondary" loading={busy}>Save correction</Button>
      </form>
      {canRetry && (
        <Button className="btn-secondary btn-sm" loading={busy} onClick={() => run(async () => {
          await api(`/api/v1/reports/${reportId}/ai`, { method: "POST" });
          setTimeout(() => router.refresh(), 2500);
          return "Analysis queued. Refreshing shortly…";
        })}>
          <RefreshCw aria-hidden size={14} strokeWidth={1.75} />Re-run analysis
        </Button>
      )}
    </div>
  );
}
