"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAction } from "@/components/account-forms";
import { api } from "@/lib/client/api";
import type { Filters } from "@/lib/validation";
import { Button } from "@/components/button";

/** Runs DBSCAN (default) or K-Means and stores the run (AI-09 … AI-13). */
export function HotspotForm({ defaults, filters }: { defaults: { eps: number; minSamples: number }; filters: Filters }) {
  const router = useRouter();
  const { busy, fields, run, messages } = useAction();
  const [algo, setAlgo] = useState<"DBSCAN" | "KMEANS">("DBSCAN");
  return (
    <form noValidate className="space-y-3" onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      const n = (k: string) => (fd.get(k) ? Number(fd.get(k)) : undefined);
      run(async () => {
        const res = await api<{ id: number }>("/api/v1/analytics/hotspots", {
          method: "POST",
          json: {
            algorithm: algo,
            ...(algo === "DBSCAN" ? { epsMeters: n("eps"), minSamples: n("minSamples") } : { k: n("k") }),
            from: filters.from, to: filters.to, wardId: filters.wardId, categoryId: filters.categoryId, status: filters.status,
          },
        });
        const sp = new URLSearchParams(window.location.search);
        sp.set("runId", String(res.id));
        router.push(`/admin/map?${sp}`);
        router.refresh();
      });
    }}>
      {messages}
      <div className="flex gap-2" role="radiogroup" aria-label="Algorithm">
        {(["DBSCAN", "KMEANS"] as const).map((a) => (
          <label key={a} className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm font-medium ${algo === a ? "knob-on border-brand text-brand" : "knob border-transparent hover:brightness-125"}`}>
            <input type="radio" className="sr-only" checked={algo === a} onChange={() => setAlgo(a)} />
            {a === "DBSCAN" ? "DBSCAN (recommended)" : "K-Means"}
          </label>
        ))}
      </div>
      {algo === "DBSCAN" ? (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="eps" className="label">Radius (metres)</label>
            <input id="eps" name="eps" type="number" min={10} max={5000} defaultValue={defaults.eps} className="input" aria-invalid={!!fields.epsMeters} />
            {fields.epsMeters && <p className="field-error">{fields.epsMeters}</p>}
          </div>
          <div>
            <label htmlFor="minSamples" className="label">Min. reports</label>
            <input id="minSamples" name="minSamples" type="number" min={2} max={50} defaultValue={defaults.minSamples} className="input" aria-invalid={!!fields.minSamples} />
            {fields.minSamples && <p className="field-error">{fields.minSamples}</p>}
          </div>
        </div>
      ) : (
        <div>
          <label htmlFor="k" className="label">Number of clusters (k)</label>
          <input id="k" name="k" type="number" min={1} max={30} defaultValue={5} className="input w-32" aria-invalid={!!fields.k} />
          {fields.k && <p className="field-error">{fields.k}</p>}
          <p className="hint">K-Means puts every report in a cluster, outliers included. Use it to compare with DBSCAN, not as the main view.</p>
        </div>
      )}
      <p className="hint">Uses the date, ward, category and status filters above. Rejected and duplicate reports are left out unless you filter by status.</p>
      <Button className="btn-primary" loading={busy}>{busy ? "Running…" : "Run clustering"}</Button>
    </form>
  );
}
