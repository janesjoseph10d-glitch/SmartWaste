import "server-only";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { databaseProblem, missingSettings } from "@/lib/config";
import { AppError, badRequest } from "@/lib/errors";
import { storable, toRowId } from "@/lib/validation";

/** Consistent JSON envelope: { ok: true, data } or { ok: false, error: { message, code, details } } */
export function ok<T>(data: T, init?: number | ResponseInit) {
  const responseInit = typeof init === "number" ? { status: init } : init;
  return NextResponse.json({ ok: true, data }, responseInit);
}

export function fail(status: number, message: string, code?: string, details?: unknown) {
  return NextResponse.json({ ok: false, error: { message, code, details } }, { status });
}

/** Wraps a route handler, mapping thrown AppError/ZodError to JSON responses. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof AppError) return fail(err.status, err.message, err.code, err.details);
      if (err instanceof ZodError) {
        return fail(400, "Please correct the highlighted fields.", "VALIDATION", fieldErrors(err));
      }
      // Two people saving the same unique value at once: both pass the earlier check, the database refuses one.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002")
        return fail(409, "This already exists. Refresh and try again.", "CONFLICT");
      console.error("[api] unexpected error:", err instanceof Error ? err.message : err);
      // Say so when the server itself is not set up: trying again cannot help then. Names only, never values.
      const missing = missingSettings();
      if (missing.length) {
        console.error("[api] settings missing or invalid:", missing.join(", "));
        return fail(503, "This site is not fully set up yet, so accounts and reports are unavailable. Please try again later.", "NOT_CONFIGURED", { missing });
      }
      if (err instanceof Prisma.PrismaClientInitializationError)
        return fail(503, "We cannot reach our database right now. Please try again in a few minutes.", "DATABASE_UNAVAILABLE", { reason: databaseProblem(err.message) });
      return fail(500, "Something went wrong on our side. Your data has not been lost; please try again.", "SERVER_ERROR");
    }
  };
}

/** One message per form field; a bad entry inside a list is reported on the list's own field. */
export function fieldErrors(err: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = String(issue.path[0] ?? "_");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export async function parseJson<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = JSON.parse(await req.text(), (_key, v) => (typeof v === "string" ? storable(v) : v));
  } catch {
    throw badRequest("Request body must be valid JSON.");
  }
  return schema.parse(body);
}

export function parseId(raw: string): number {
  const id = toRowId(raw);
  if (id === null) throw badRequest("Invalid id.");
  return id;
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "local").trim();
}
