"use client";

import { useEffect } from "react";
import { Canvas } from "@/components/canopy";

/** Shown when a page fails to load, e.g. because the database is unreachable. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <main id="main" className="on-dark flex flex-1 items-center justify-center px-4 py-16">
      <Canvas dark />
      <div className="card enter pad w-full max-w-md text-center" role="alert">
        <h1 className="page-title">This page could not load</h1>
        <p className="mt-2 text-sm text-muted">Nothing you saved is lost. Check your connection and try again.</p>
        <button type="button" className="btn-primary mt-4" onClick={() => retry()}>Try again</button>
      </div>
    </main>
  );
}
