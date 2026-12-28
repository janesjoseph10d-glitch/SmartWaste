"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCheck } from "lucide-react";
import { api } from "@/lib/client/api";
import { useAction } from "./account-forms";
import { Button } from "@/components/button";

/** Clears the citizen's completed reports from their lists, after a confirmation step. */
export function ClearCompleted({ count }: { count: number }) {
  const router = useRouter();
  const { busy, run, messages } = useAction();
  const [asking, setAsking] = useState(false);
  const what = count === 1 ? "1 completed report" : `${count} completed reports`;

  if (!asking) {
    return (
      <button type="button" className="btn-secondary btn-sm" onClick={() => setAsking(true)}>
        <CheckCheck aria-hidden size={16} strokeWidth={1.75} />
        Clear completed ({count})
      </button>
    );
  }
  return (
    <div role="group" aria-label="Confirm clearing" className="card enter w-full pad">
      <p className="text-sm font-semibold">Clear {what} from your list?</p>
      <p className="hint">You can&apos;t undo this. The corporation keeps its records, and a report comes back if it is reopened.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          type="button"
          autoFocus
          className="btn-primary btn-sm"
          loading={busy}
          onClick={() => run(async () => {
            await api("/api/v1/reports/clear-completed", { method: "POST" });
            setAsking(false);
            router.push("/citizen/reports");
            router.refresh();
          })}
        >
          {busy ? "Clearing…" : "Yes, clear"}
        </Button>
        <Button type="button" className="btn-secondary btn-sm" loading={busy} onClick={() => setAsking(false)}>Cancel</Button>
      </div>
      <div className="mt-2 empty:hidden">{messages}</div>
    </div>
  );
}
