"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FormMessage } from "@/components/form-message";
import { api, ApiError } from "@/lib/client/api";
import { draftSaved } from "@/lib/client/drafts";
import { Button } from "@/components/button";

export function useAction() {
  // A transition stays pending until the router.push/refresh inside it has rendered, so loaders do too.
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  function run(fn: () => Promise<string | void>) {
    return new Promise<boolean>((resolve) => startTransition(async () => resolve(await attempt(fn))));
  }
  async function attempt(fn: () => Promise<string | void>) {
    setError(null);
    setSuccess(null);
    setFields({});
    try {
      const msg = await fn();
      draftSaved();
      if (msg) setSuccess(msg);
      return true;
    } catch (e) {
      if (e instanceof ApiError) {
        setError(e.message);
        setFields(e.fields);
      } else setError("Something went wrong. Please try again.");
      return false;
    }
  }
  const messages = (
    <>
      {error && <FormMessage kind="error">{error}</FormMessage>}
      {success && <FormMessage kind="success">{success}</FormMessage>}
    </>
  );
  // For small inline forms with no room for a message under each field: the reason itself.
  const reason = Object.values(fields)[0] ?? error;
  return { busy, error, reason, success, fields, run, messages, setFields };
}

export function ProfileForm({ user, wards, canChooseWard }: { user: { name: string; phone: string | null; wardId: number | null }; wards: { id: number; wardName: string; wardCode: string }[]; canChooseWard: boolean }) {
  const router = useRouter();
  const { busy, fields, run, messages } = useAction();
  return (
    <form noValidate method="post" className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const ward = fd.get("wardId");
      run(async () => {
        await api("/api/v1/auth/profile", {
          method: "PATCH",
          json: {
            name: fd.get("name"),
            phone: (fd.get("phone") as string) || undefined,
            ...(canChooseWard ? { wardId: ward ? Number(ward) : null } : {}),
          },
        });
        router.refresh();
        return "Profile saved.";
      });
    }}>
      {messages}
      <div>
        <label htmlFor="name" className="label">Name</label>
        <input id="name" name="name" className="input" defaultValue={user.name} required aria-invalid={!!fields.name} />
        {fields.name && <p className="field-error">{fields.name}</p>}
      </div>
      <div>
        <label htmlFor="phone" className="label">Phone <span className="font-normal text-muted">(optional)</span></label>
        <input id="phone" name="phone" type="tel" className="input" defaultValue={user.phone ?? ""} autoComplete="tel" aria-invalid={!!fields.phone} />
        {fields.phone && <p className="field-error">{fields.phone}</p>}
      </div>
      {canChooseWard && (
        <div>
          <label htmlFor="wardId" className="label">Home ward <span className="font-normal text-muted">(optional)</span></label>
          <select id="wardId" name="wardId" className="input" defaultValue={user.wardId ?? ""}>
            <option value="">Not specified</option>
            {wards.map((w) => <option key={w.id} value={w.id}>{w.wardCode} — {w.wardName}</option>)}
          </select>
        </div>
      )}
      <Button className="btn-primary" loading={busy}>Save</Button>
    </form>
  );
}

export function PasswordForm() {
  const { busy, fields, run, messages } = useAction();
  return (
    <form noValidate method="post" className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const fd = new FormData(form);
      run(async () => {
        await api("/api/v1/auth/password", { method: "PATCH", json: { currentPassword: fd.get("currentPassword"), newPassword: fd.get("newPassword") } });
        form.reset();
        return "Password changed.";
      });
    }}>
      {messages}
      <div>
        <label htmlFor="currentPassword" className="label">Current password</label>
        <input id="currentPassword" name="currentPassword" type="password" className="input" autoComplete="current-password" aria-invalid={!!fields.currentPassword} />
        {fields.currentPassword && <p className="field-error">{fields.currentPassword}</p>}
      </div>
      <div>
        <label htmlFor="newPassword" className="label">New password</label>
        <input id="newPassword" name="newPassword" type="password" className="input" autoComplete="new-password" aria-invalid={!!fields.newPassword} aria-describedby="pw-hint" />
        {fields.newPassword ? <p className="field-error">{fields.newPassword}</p> : <p id="pw-hint" className="hint">At least 8 characters, with a letter and a number.</p>}
      </div>
      <Button className="btn-primary" loading={busy}>Change password</Button>
    </form>
  );
}
