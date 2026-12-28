"use client";

export class ApiError extends Error {
  constructor(public status: number, message: string, public fields: Record<string, string> = {}) {
    super(message);
  }
}

/** The session has ended: log in again, then come back to this page. */
export function toLogin() {
  window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
}

/** fetch wrapper for the /api/v1 JSON envelope. Throws ApiError with field errors for forms. */
export async function api<T = unknown>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(path, {
      ...rest,
      headers: { ...(json !== undefined ? { "content-type": "application/json" } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      credentials: "same-origin",
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check your connection and try again — your input has been kept.");
  }
  let body: { ok?: boolean; data?: T; error?: { message?: string; details?: unknown } } | null = null;
  try {
    body = await res.json();
  } catch {
    /* non-JSON */
  }
  if (!res.ok || !body?.ok) {
    const details = body?.error?.details;
    const fields = details && typeof details === "object" ? (details as Record<string, string>) : {};
    if (res.status === 401 && typeof window !== "undefined" && !path.includes("/auth/login")) toLogin();
    throw new ApiError(res.status, body?.error?.message ?? `Request failed (${res.status}).`, fields);
  }
  return body.data as T;
}
