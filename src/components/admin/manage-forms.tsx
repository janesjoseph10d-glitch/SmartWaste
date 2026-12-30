"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAction } from "@/components/account-forms";
import { api } from "@/lib/client/api";
import type { Settings } from "@/lib/settings";
import { Button } from "@/components/button";
import { LocationPickerMap } from "@/components/map";

type Ward = { id: number; wardName: string; wardCode: string };

function Input({ id, label, error, hint, ...rest }: { id: string; label: string; error?: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input id={id} name={id} className="input" aria-invalid={!!error} {...rest} />
      {error ? <p className="field-error">{error}</p> : hint ? <p className="hint">{hint}</p> : null}
    </div>
  );
}

/* ---------------- Users (FR-21) ---------------- */

export function CreateUserForm({ wards }: { wards: Ward[] }) {
  const router = useRouter();
  const { busy, fields, run, messages } = useAction();
  return (
    <form noValidate method="post" className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const fd = new FormData(form);
      run(async () => {
        await api("/api/v1/admin/users", {
          method: "POST",
          json: {
            name: fd.get("name"), email: fd.get("email"), phone: (fd.get("phone") as string) || undefined,
            role: fd.get("role"), wardId: fd.get("wardId") ? Number(fd.get("wardId")) : null, password: fd.get("password"),
          },
        });
        form.reset();
        router.refresh();
        return "Account created. Share the temporary password with the person securely.";
      });
    }}>
      {messages}
      <div className="grid gap-4 sm:grid-cols-2">
        <Input id="name" label="Full name" error={fields.name} required />
        <Input id="email" label="Email" type="email" error={fields.email} required />
        <Input id="phone" label="Phone (optional)" type="tel" error={fields.phone} />
        <div>
          <label htmlFor="role" className="label">Role</label>
          <select id="role" name="role" className="input" defaultValue="WORKER">
            <option value="WORKER">Sanitation worker</option>
            <option value="ADMIN">Corporation admin</option>
          </select>
        </div>
        <div>
          <label htmlFor="wardId" className="label">Ward (optional)</label>
          <select id="wardId" name="wardId" className="input" defaultValue="">
            <option value="">None</option>
            {wards.map((w) => <option key={w.id} value={w.id}>{w.wardCode} — {w.wardName}</option>)}
          </select>
        </div>
        <Input id="password" label="Temporary password" type="text" autoComplete="off" error={fields.password} hint="At least 8 characters, with a letter and a number." />
      </div>
      <Button className="btn-primary" loading={busy}>Create account</Button>
    </form>
  );
}

export function UserRowActions({ user, wards, isSelf }: { user: { id: number; isActive: boolean; wardId: number | null; role: string }; wards: Ward[]; isSelf: boolean }) {
  const router = useRouter();
  const { busy, reason, run } = useAction();
  const [pw, setPw] = useState<string | null>(null);
  const patch = (json: unknown) => run(async () => {
    await api(`/api/v1/admin/users/${user.id}`, { method: "PATCH", json });
    router.refresh();
  });
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap gap-2">
        {user.role !== "CITIZEN" && (
          <>
            <label htmlFor={`ward-${user.id}`} className="sr-only">Ward</label>
            <select id={`ward-${user.id}`} className="input py-1.5 text-base sm:text-sm sm:w-36" defaultValue={user.wardId ?? ""} disabled={busy} onChange={(e) => patch({ wardId: e.target.value ? Number(e.target.value) : null })}>
              <option value="">No ward</option>
              {wards.map((w) => <option key={w.id} value={w.id}>{w.wardCode}</option>)}
            </select>
          </>
        )}
        {pw === null ? (
          <button className="btn-secondary btn-sm" disabled={busy} onClick={() => setPw("")}>Reset password</button>
        ) : (
          <form method="post" className="flex gap-1" onSubmit={(e) => { e.preventDefault(); patch({ password: pw }).then((ok) => ok && setPw(null)); }}>
            <label htmlFor={`pw-${user.id}`} className="sr-only">New password</label>
            <input id={`pw-${user.id}`} className="input w-36 py-1.5 text-base sm:text-sm" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password" autoFocus />
            <Button className="btn-primary btn-sm" loading={busy}>Set</Button>
            <button type="button" className="btn-secondary btn-sm" onClick={() => setPw(null)}>Cancel</button>
          </form>
        )}
        {!isSelf && (
          <Button className={user.isActive ? "btn-secondary btn-sm text-danger" : "btn-secondary btn-sm"} loading={busy} onClick={() => patch({ isActive: !user.isActive })}>
            {user.isActive ? "Deactivate" : "Activate"}
          </Button>
        )}
      </div>
      {reason && <p className="field-error" role="alert">{reason}</p>}
    </div>
  );
}

/* ---------------- Wards & categories ---------------- */

type Centre = { lat: number; lng: number };

export function CreateWardForm() {
  const router = useRouter();
  const { busy, fields, run, messages } = useAction();
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [picking, setPicking] = useState(false);
  const centre: Centre | null = lat && lng && Math.abs(Number(lat)) <= 90 && Math.abs(Number(lng)) <= 180 ? { lat: Number(lat), lng: Number(lng) } : null;
  return (
    <form noValidate method="post" className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const fd = new FormData(form);
      run(async () => {
        await api("/api/v1/admin/wards", { method: "POST", json: { wardName: fd.get("wardName"), wardCode: fd.get("wardCode"), centerLat: lat ? Number(lat) : null, centerLng: lng ? Number(lng) : null } });
        form.reset();
        setLat("");
        setLng("");
        setPicking(false);
        router.refresh();
        return "Ward added.";
      });
    }}>
      {messages}
      <div className="grid gap-4 sm:grid-cols-2">
        <Input id="wardCode" label="Ward code" error={fields.wardCode} placeholder="e.g. W-23" />
        <Input id="wardName" label="Ward name" error={fields.wardName} />
        <Input id="centerLat" label="Centre latitude" type="number" step="any" min={-90} max={90} value={lat} onChange={(e) => setLat(e.target.value)} error={fields.centerLat} />
        <Input id="centerLng" label="Centre longitude" type="number" step="any" min={-180} max={180} value={lng} onChange={(e) => setLng(e.target.value)} error={fields.centerLng} />
      </div>
      {picking ? (
        <LocationPickerMap label="Map to choose the centre of the ward on" height="h-80" value={centre} onChange={(a, b) => { setLat(a.toFixed(6)); setLng(b.toFixed(6)); }} />
      ) : (
        <button type="button" className="btn-secondary btn-sm" onClick={() => setPicking(true)}>Choose the centre on a map</button>
      )}
      <p className="hint">Reports are assigned to the ward with the nearest centre point.</p>
      <Button className="btn-primary" loading={busy}>Add ward</Button>
    </form>
  );
}

export function CreateCategoryForm() {
  const router = useRouter();
  const { busy, fields, run, messages } = useAction();
  return (
    <form noValidate method="post" className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const fd = new FormData(form);
      run(async () => {
        await api("/api/v1/admin/categories", { method: "POST", json: { name: fd.get("catName"), description: (fd.get("catDesc") as string) || undefined } });
        form.reset();
        router.refresh();
        return "Category added.";
      });
    }}>
      {messages}
      <Input id="catName" label="Name" error={fields.name} />
      <Input id="catDesc" label="Description (optional)" error={fields.description} />
      <Button className="btn-primary" loading={busy}>Add category</Button>
    </form>
  );
}

/** Inline rename + activate/deactivate for a ward or category row. */
export function EntityRowActions({ kind, id, name, isActive, centre }: { kind: "wards" | "categories"; id: number; name: string; isActive: boolean; /** For wards: the centre point, or null when there is none. */ centre?: Centre | null }) {
  const router = useRouter();
  const { busy, reason, run } = useAction();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [moved, setMoved] = useState<Centre | null>(null);
  const [moving, setMoving] = useState(false);
  const nameKey = kind === "wards" ? "wardName" : "name";
  const patch = (json: unknown) => run(async () => {
    await api(`/api/v1/admin/${kind}/${id}`, { method: "PATCH", json });
    router.refresh();
  });
  const stopMoving = () => { setMoving(false); setMoved(null); };
  return (
    <div className={`flex flex-col items-end gap-1 ${moving ? "w-full" : ""}`}>
      <div className="flex flex-wrap justify-end gap-2">
        {editing ? (
          <form method="post" className="flex gap-1" onSubmit={(e) => { e.preventDefault(); patch({ [nameKey]: value }).then((ok) => ok && setEditing(false)); }}>
            <label htmlFor={`rn-${kind}-${id}`} className="sr-only">Name</label>
            <input id={`rn-${kind}-${id}`} className="input w-40 py-1.5 text-base sm:text-sm" value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
            <Button className="btn-primary btn-sm" loading={busy}>Save</Button>
            <button type="button" className="btn-secondary btn-sm" onClick={() => { setEditing(false); setValue(name); }}>Cancel</button>
          </form>
        ) : (
          <button className="btn-secondary btn-sm" onClick={() => setEditing(true)}>Rename</button>
        )}
        {centre !== undefined && !moving && <button type="button" className="btn-secondary btn-sm" onClick={() => setMoving(true)}>{centre ? "Move centre" : "Set centre"}</button>}
        <Button className="btn-secondary btn-sm" loading={busy} onClick={() => patch({ isActive: !isActive })}>{isActive ? "Deactivate" : "Activate"}</Button>
      </div>
      {moving && (
        <div className="mt-2 w-full">
          <LocationPickerMap label={`Map to choose the centre of ${name} on`} height="h-80" value={moved ?? centre ?? null} onChange={(lat, lng) => setMoved({ lat, lng })} />
          <div className="mt-2 flex justify-end gap-2">
            <button type="button" className="btn-secondary btn-sm" onClick={stopMoving}>Cancel</button>
            <Button type="button" className="btn-primary btn-sm" disabled={!moved} loading={busy} onClick={() => patch({ centerLat: moved!.lat, centerLng: moved!.lng }).then((ok) => ok && stopMoving())}>Save centre</Button>
          </div>
        </div>
      )}
      {reason && <p className="field-error" role="alert">{reason}</p>}
    </div>
  );
}

/* ---------------- Settings ---------------- */

export function SettingsForm({ settings }: { settings: Settings }) {
  const router = useRouter();
  const { busy, fields, run, messages } = useAction();
  return (
    <form noValidate method="post" className="space-y-6" onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      // A blank box must be refused, not saved as 0.
      const n = (k: string) => (fd.get(k) ? Number(fd.get(k)) : null);
      const threshold = n("aiConfidenceThreshold");
      run(async () => {
        await api("/api/v1/admin/settings", {
          method: "PUT",
          json: {
            aiConfidenceThreshold: threshold === null ? null : threshold / 100,
            dbscanEpsMeters: n("dbscanEpsMeters"),
            dbscanMinSamples: n("dbscanMinSamples"),
            duplicateRadiusMeters: n("duplicateRadiusMeters"),
            duplicateWindowDays: n("duplicateWindowDays"),
            priorities: String(fd.get("priorities")).split(",").map((s) => s.trim().toUpperCase()).filter(Boolean),
          },
        });
        router.refresh();
        return "Settings saved. The change is recorded in the audit log.";
      });
    }}>
      {messages}
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="section-title mb-3">AI suggestions</legend>
        <Input id="aiConfidenceThreshold" label="Confidence threshold (%)" type="number" min={0} max={100} defaultValue={Math.round(settings.aiConfidenceThreshold * 100)} error={fields.aiConfidenceThreshold} hint="Below this, a suggestion is marked “Needs manual review”." />
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="section-title mb-3">Hotspot detection (DBSCAN defaults)</legend>
        <Input id="dbscanEpsMeters" label="Radius (metres)" type="number" min={10} max={5000} defaultValue={settings.dbscanEpsMeters} error={fields.dbscanEpsMeters} />
        <Input id="dbscanMinSamples" label="Minimum reports per cluster" type="number" min={2} max={50} defaultValue={settings.dbscanMinSamples} error={fields.dbscanMinSamples} />
      </fieldset>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="section-title mb-3">Duplicate detection</legend>
        <Input id="duplicateRadiusMeters" label="Distance (metres)" type="number" min={5} max={1000} defaultValue={settings.duplicateRadiusMeters} error={fields.duplicateRadiusMeters} />
        <Input id="duplicateWindowDays" label="Time window (days)" type="number" min={1} max={90} defaultValue={settings.duplicateWindowDays} error={fields.duplicateWindowDays} />
      </fieldset>
      <fieldset>
        <legend className="section-title mb-3">Priority levels</legend>
        <Input id="priorities" label="Lowest to highest, comma-separated" defaultValue={settings.priorities.join(", ")} error={fields.priorities} hint="CAPITAL letters and underscores, 2–8 levels." />
      </fieldset>
      <Button className="btn-primary" loading={busy}>Save settings</Button>
    </form>
  );
}
