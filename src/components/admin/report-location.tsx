"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Move } from "lucide-react";
import { useAction } from "@/components/account-forms";
import { Button } from "@/components/button";
import { LocationPickerMap, SingleLocationMap } from "@/components/map";
import { api } from "@/lib/client/api";

/** Where the waste is, and for staff a way to put a wrong pin right. The change goes into the audit log. */
export function ReportLocation({ reportId, lat, lng }: { reportId: number; lat: number; lng: number }) {
  const router = useRouter();
  const { busy, reason, run } = useAction();
  const [editing, setEditing] = useState(false);
  const [at, setAt] = useState({ lat, lng });
  const changed = at.lat !== lat || at.lng !== lng;
  function stop() {
    setEditing(false);
    setAt({ lat, lng });
  }
  if (!editing) {
    return (
      <>
        <SingleLocationMap lat={lat} lng={lng} />
        <button type="button" className="btn-secondary btn-sm mt-3" onClick={() => setEditing(true)}><Move aria-hidden size={14} strokeWidth={1.75} />Correct the location</button>
      </>
    );
  }
  return (
    <>
      <LocationPickerMap label="Map to correct the location on" value={at} onChange={(a, b) => setAt({ lat: a, lng: b })} />
      <p className="hint">Drag the pin, tap the map or search. The ward is set again from the new place.</p>
      <div className="mt-3 flex gap-2">
        <Button type="button" className="btn-primary btn-sm" disabled={!changed} loading={busy} onClick={() => run(async () => {
          await api(`/api/v1/reports/${reportId}`, { method: "PATCH", json: { latitude: at.lat, longitude: at.lng } });
          router.refresh();
        })}>Save location</Button>
        <button type="button" className="btn-secondary btn-sm" onClick={stop}>Cancel</button>
      </div>
      {reason && <p className="field-error" role="alert">{reason}</p>}
    </>
  );
}
