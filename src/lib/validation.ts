import { z } from "zod";
import { AI_LABELS, REPORT_STATUSES, SEVERITY_BANDS } from "@/lib/constants";
import { isCalendarDay } from "@/lib/dates";
import { TRAVEL_MODES } from "@/lib/geo/routes";

// Server-side validation schemas (client forms mirror these rules).

/** Largest id the database can hold (a 32-bit integer). Anything above it is an error in PostgreSQL, not just "not found". */
export const MAX_ID = 2_147_483_647;
export const rowId = z.number().int().positive().max(MAX_ID, "Invalid choice.");

/** Row id from an address, or null when it cannot be one. */
export function toRowId(v: unknown): number | null {
  const r = rowId.safeParse(Number(v));
  return r.success ? r.data : null;
}

/** PostgreSQL refuses text with a NUL character or half of a surrogate pair (a cut-off emoji). */
export function storable(s: string): string {
  return s.replaceAll("\0", "").toWellFormed();
}

const email = z.string().trim().toLowerCase().email("Enter a valid email address.").max(120);
const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ]{10,15}$/, "Enter a valid phone number (10–15 digits).")
  .optional()
  .or(z.literal("").transform(() => undefined));
export const password = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128)
  .regex(/[A-Za-z]/, "Password must contain a letter.")
  .regex(/[0-9]/, "Password must contain a number.");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  email,
  phone,
  password,
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(128),
});

export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ token: z.string().min(20).max(200), password });

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Use at least 2 characters.").max(80),
  phone,
  wardId: rowId.nullable().optional(),
});

export const changePasswordSchema = z.object({ currentPassword: z.string().min(1), newPassword: password });

const day = z.string().refine(isCalendarDay, "Enter a valid date.");

const latitude = z.number({ message: "Location is required." }).min(-90).max(90);
const longitude = z.number({ message: "Location is required." }).min(-180).max(180);

/** "lat,lng" in an address, as numbers. */
const point = z
  .string()
  .regex(/^-?\d{1,2}(\.\d{1,15})?,-?\d{1,3}(\.\d{1,15})?$/, "Choose a valid place.")
  .transform((v) => v.split(",").map(Number))
  .pipe(z.tuple([latitude, longitude]))
  .transform(([lat, lng]) => ({ lat, lng }));

export const placeSearchSchema = z.object({
  q: z.string().transform((s) => storable(s).replace(/\s+/g, " ").trim()).pipe(z.string().min(2, "Type at least 2 characters.").max(120)),
  lat: z.coerce.number().pipe(latitude),
  lng: z.coerce.number().pipe(longitude),
});

export const routeSchema = z.object({ from: point, to: point, mode: z.enum(TRAVEL_MODES).default("car") });

/** Fields of the multipart report form (photos validated separately in storage.ts). */
export const createReportSchema = z.object({
  latitude,
  longitude,
  locationSource: z.enum(["GPS", "MAP_PIN"]),
  locationAccuracy: z.number().min(0).max(50_000_000).optional(),
  categoryId: rowId.nullable(), // null = "Not sure"
  description: z.string().trim().max(1000, "Description is too long (max 1000 characters).").optional(),
  addressText: z.string().trim().max(200).optional(),
  severity: z.enum(SEVERITY_BANDS).optional(),
});

export const reviewSchema = z
  .object({
    decision: z.enum(["UNDER_REVIEW", "APPROVED", "REJECTED", "DUPLICATE"]),
    note: z.string().trim().max(500).optional(),
    duplicateOfReference: z.string().trim().max(40).optional(),
    priority: z.string().trim().min(1).max(20).optional(),
  })
  .refine((v) => !(v.decision === "REJECTED" || v.decision === "DUPLICATE") || (v.note && v.note.length >= 3), {
    message: "A reason is required.",
    path: ["note"],
  })
  .refine((v) => v.decision !== "DUPLICATE" || !!v.duplicateOfReference, {
    message: "Enter the reference number of the original report.",
    path: ["duplicateOfReference"],
  });

export const assignSchema = z.object({
  workerId: z.number().int().positive("Choose a worker.").max(MAX_ID, "Choose a worker."),
  priority: z.string().trim().min(2).max(20),
  dueAt: z
    .string()
    .datetime({ offset: true, message: "Invalid due date." })
    .or(z.string().refine(isCalendarDay, "Invalid due date."))
    .optional()
    .or(z.literal("").transform(() => undefined)),
  note: z.string().trim().max(500).optional(),
});

export const reopenSchema = z.object({ note: z.string().trim().min(3, "A reason is required.").max(500) });

export const reportPatchSchema = z.object({
  wardId: rowId.nullable().optional(),
  priority: z.string().trim().min(1).max(20).optional(),
  categoryId: rowId.nullable().optional(),
  addressText: z.string().trim().max(200).optional(),
  description: z.string().trim().max(1000).optional(),
  latitude: latitude.optional(),
  longitude: longitude.optional(),
}).refine((v) => (v.latitude === undefined) === (v.longitude === undefined), { message: "Send both latitude and longitude.", path: ["latitude"] });

export const aiCorrectionSchema = z.object({
  correctedCategory: z.enum(AI_LABELS).optional(),
  correctedQuantity: z.enum(SEVERITY_BANDS).optional(),
}).refine((v) => v.correctedCategory || v.correctedQuantity, { message: "Choose a category or a size to correct.", path: ["correctedCategory"] });

export const taskStatusSchema = z.object({
  status: z.enum(["IN_PROGRESS"]),
  workNotes: z.string().trim().max(1000).optional(),
});

/** The note sent with the after-cleanup photo. Browsers send line breaks in a form as two characters; they count as one. */
export const completionSchema = z.object({
  completionNote: z.string().transform((s) => storable(s).replace(/\r\n/g, "\n").trim())
    .pipe(z.string().min(3, "A completion note is required.").max(500, "Use at most 500 characters.")),
});

export const workNotesSchema = z.object({ workNotes: z.string().trim().min(1).max(1000) });

/** One status, or a comma-separated group such as "SUBMITTED,UNDER_REVIEW" (dashboard tiles). */
const statusGroup = z
  .string()
  .max(120)
  .refine((v) => v.split(",").every((x) => (REPORT_STATUSES as readonly string[]).includes(x)), "Invalid status.");

export const filtersSchema = z.object({
  from: day.optional(),
  to: day.optional(),
  wardId: z.coerce.number().pipe(rowId).optional(),
  categoryId: z.coerce.number().int().min(0).max(MAX_ID).optional(), // 0 = Not sure / uncategorised
  status: statusGroup.optional(),
  priority: z.string().max(20).optional(),
  q: z.string().trim().max(60).optional(),
});
export type Filters = z.infer<typeof filtersSchema>;

export function parseFilters(params: URLSearchParams | Record<string, string | string[] | undefined>): Filters {
  const obj: Record<string, string> = {};
  const entries: [string, string | undefined][] =
    params instanceof URLSearchParams ? [...params.entries()] : Object.entries(params).map(([k, v]): [string, string | undefined] => [k, Array.isArray(v) ? v[0] : v]);
  for (const [k, v] of entries) {
    const text = typeof v === "string" ? storable(v) : "";
    if (text) obj[k] = text;
  }
  let r = filtersSchema.safeParse(obj);
  if (!r.success) {
    // Leave out only the values that are wrong; the other filters still apply.
    for (const issue of r.error.issues) delete obj[String(issue.path[0])];
    r = filtersSchema.safeParse(obj);
  }
  return r.success ? r.data : {};
}

/** Page number from a URL: a whole number from 1, whatever was typed. */
export function parsePage(v: string | string[] | null | undefined): number {
  const n = Math.floor(Number(Array.isArray(v) ? v[0] : v));
  return n >= 1 ? Math.min(n, 1_000_000) : 1;
}

/** Rows per page from a URL: 1 to `max`, or the default when it is not a usable number. */
export function parsePageSize(v: string | null | undefined, fallback = 20, max = 100): number {
  const n = Math.floor(Number(v));
  return n >= 1 ? Math.min(n, max) : fallback;
}

export const userCreateSchema = z.object({
  name: z.string().trim().min(2, "Use at least 2 characters.").max(80),
  email,
  phone,
  role: z.enum(["WORKER", "ADMIN"]),
  wardId: rowId.nullable().optional(),
  password,
});

export const userUpdateSchema = z.object({
  name: z.string().trim().min(2, "Use at least 2 characters.").max(80).optional(),
  phone,
  wardId: rowId.nullable().optional(),
  isActive: z.boolean().optional(),
  password: password.optional(),
});

const wardFields = z.object({
  wardName: z.string().trim().min(2, "Use at least 2 characters.").max(80),
  wardCode: z.string().trim().min(1, "Enter a ward code.").max(20).regex(/^[A-Za-z0-9-]+$/, "Letters, numbers and hyphens only."),
  centerLat: z.number().min(-90).max(90).nullable().optional(),
  centerLng: z.number().min(-180).max(180).nullable().optional(),
  isActive: z.boolean().optional(),
});
/** Half a centre point would leave the ward out when reports are matched to wards, without a word. */
const wholeCentre = (v: { centerLat?: number | null; centerLng?: number | null }) => (v.centerLat == null) === (v.centerLng == null);
const halfCentre = { message: "Enter both latitude and longitude, or neither.", path: ["centerLat"] };
export const wardSchema = wardFields.refine(wholeCentre, halfCentre);
export const wardPatchSchema = wardFields.partial().refine(wholeCentre, halfCentre);

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Use at least 2 characters.").max(40),
  description: z.string().trim().max(200).optional(),
  isActive: z.boolean().optional(),
});

export const hotspotRunSchema = z.object({
  algorithm: z.enum(["DBSCAN", "KMEANS"]).default("DBSCAN"),
  epsMeters: z.number().min(10, "Use 10 to 5000 metres.").max(5000, "Use 10 to 5000 metres.").optional(),
  minSamples: z.number().int("Use a whole number.").min(2, "Use 2 to 50.").max(50, "Use 2 to 50.").optional(),
  k: z.number().int("Use a whole number.").min(1, "Use 1 to 30.").max(30, "Use 1 to 30.").optional(),
  from: day.optional(),
  to: day.optional(),
  wardId: rowId.optional(),
  categoryId: z.number().int().min(0).max(MAX_ID).optional(),
  status: statusGroup.optional(),
});
