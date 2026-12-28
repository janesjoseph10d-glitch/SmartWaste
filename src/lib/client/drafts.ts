"use client";

// Forms being filled in. LiveRefresh leaves the page alone while there are any, because new data from
// the server can rebuild a form and wipe what was typed.
const drafts = new Set<HTMLFormElement>();
let submitted: HTMLFormElement | null = null;

export function trackDrafts(): () => void {
  const onInput = (e: Event) => {
    const form = (e.target as Element | null)?.closest?.("form");
    if (form && form.role !== "search") drafts.add(form); // half a search is no loss, and refreshing keeps it
  };
  const onSubmit = (e: Event) => {
    submitted = e.target as HTMLFormElement;
  };
  const onReset = (e: Event) => drafts.delete(e.target as HTMLFormElement);
  document.addEventListener("input", onInput);
  document.addEventListener("submit", onSubmit, true);
  document.addEventListener("reset", onReset);
  return () => {
    document.removeEventListener("input", onInput);
    document.removeEventListener("submit", onSubmit, true);
    document.removeEventListener("reset", onReset);
  };
}

/** The form sent last was saved, so there is nothing left in it to lose. A refused one keeps its draft. */
export function draftSaved() {
  if (submitted) drafts.delete(submitted);
  submitted = null;
}

export function hasDrafts(): boolean {
  for (const form of drafts) if (!form.isConnected) drafts.delete(form);
  return drafts.size > 0;
}
