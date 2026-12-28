// Shared enumerations. Stored as strings in the database (portable across SQLite/MySQL)
// and validated here.

export const ROLES = ["CITIZEN", "WORKER", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];

export const REPORT_STATUSES = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "ASSIGNED",
  "IN_PROGRESS",
  "COMPLETED",
  "REJECTED",
  "DUPLICATE",
  "REOPENED",
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const STATUS_LABELS: Record<ReportStatus, string> = {
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under Review",
  APPROVED: "Approved",
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  REJECTED: "Rejected",
  DUPLICATE: "Duplicate",
  REOPENED: "Reopened",
};

export const TASK_STATUSES = ["ASSIGNED", "IN_PROGRESS", "COMPLETED", "REASSIGNED", "CANCELLED"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const DEFAULT_PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"];

export const SEVERITY_BANDS = ["SMALL", "MEDIUM", "LARGE"] as const;
export type SeverityBand = (typeof SEVERITY_BANDS)[number];
export const SEVERITY_LABELS: Record<SeverityBand, string> = {
  SMALL: "Small (fits in a few bags)",
  MEDIUM: "Medium (a handcart load)",
  LARGE: "Large (needs a vehicle)",
};

/** AI label set (SRS §5.1). "Other" is the Unknown/Other outcome. */
export const AI_LABELS = ["Plastic", "Organic", "Construction Debris", "Other"] as const;
export type AiLabel = (typeof AI_LABELS)[number];

export const AI_RESULT_STATUSES = ["PENDING", "COMPLETED", "NEEDS_REVIEW", "FAILED", "DISABLED"] as const;
export type AiResultStatus = (typeof AI_RESULT_STATUSES)[number];

export const ALLOWED_IMAGE_MIME = ["image/jpeg", "image/png", "image/webp"] as const;

/** Statuses excluded from hotspot clustering (AI-09: non-rejected reports). */
export const NON_ELIGIBLE_HOTSPOT_STATUSES: ReportStatus[] = ["REJECTED", "DUPLICATE"];

export function isRole(v: unknown): v is Role {
  return typeof v === "string" && (ROLES as readonly string[]).includes(v);
}
export function isReportStatus(v: unknown): v is ReportStatus {
  return typeof v === "string" && (REPORT_STATUSES as readonly string[]).includes(v);
}
