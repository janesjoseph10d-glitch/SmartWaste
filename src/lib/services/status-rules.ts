import type { ReportStatus, Role, TaskStatus } from "@/lib/constants";

// Central status-transition rules (SRS §10.3). Pure so it can be unit tested.
// Business rules: a worker cannot approve/reject; a citizen cannot mark completed;
// reopening and reassignment retain history (enforced by the services that call this).

type Rule = { from: ReportStatus[]; to: ReportStatus; roles: Role[]; requiresNote?: boolean };

export const TRANSITIONS: Rule[] = [
  { from: ["SUBMITTED", "REOPENED"], to: "UNDER_REVIEW", roles: ["ADMIN"] },
  { from: ["SUBMITTED", "UNDER_REVIEW"], to: "APPROVED", roles: ["ADMIN"] },
  { from: ["SUBMITTED", "UNDER_REVIEW"], to: "REJECTED", roles: ["ADMIN"], requiresNote: true },
  { from: ["SUBMITTED", "UNDER_REVIEW"], to: "DUPLICATE", roles: ["ADMIN"], requiresNote: true },
  { from: ["REJECTED", "DUPLICATE"], to: "UNDER_REVIEW", roles: ["ADMIN"], requiresNote: true },
  // ASSIGNED → ASSIGNED and IN_PROGRESS → ASSIGNED are reassignment to another worker (FR-22).
  { from: ["APPROVED", "REOPENED", "ASSIGNED", "IN_PROGRESS"], to: "ASSIGNED", roles: ["ADMIN"] },
  { from: ["ASSIGNED"], to: "IN_PROGRESS", roles: ["WORKER"] },
  { from: ["IN_PROGRESS"], to: "COMPLETED", roles: ["WORKER"] },
  { from: ["COMPLETED"], to: "REOPENED", roles: ["ADMIN"], requiresNote: true },
];

export function findTransition(from: ReportStatus, to: ReportStatus, role: Role): Rule | undefined {
  return TRANSITIONS.find((r) => r.to === to && r.from.includes(from) && r.roles.includes(role));
}

export function canTransition(from: ReportStatus, to: ReportStatus, role: Role): boolean {
  return !!findTransition(from, to, role);
}

export function nextStatuses(from: ReportStatus, role: Role): ReportStatus[] {
  return TRANSITIONS.filter((r) => r.from.includes(from) && r.roles.includes(role)).map((r) => r.to);
}

const TASK_ORDER: Record<TaskStatus, number> = { IN_PROGRESS: 0, ASSIGNED: 1, COMPLETED: 2, REASSIGNED: 3, CANCELLED: 3 };
/** Sorts a worker's list: work under way, then new tasks, then finished ones. Keeps the order within each. */
export const byTaskStatus = (a: { taskStatus: string }, b: { taskStatus: string }) =>
  (TASK_ORDER[a.taskStatus as TaskStatus] ?? 9) - (TASK_ORDER[b.taskStatus as TaskStatus] ?? 9);

/** Why a report cannot be marked a duplicate of `original`, or null when it can. Every duplicate must point at a report that will be cleaned. */
export function duplicateProblem(originalStatus: string, hasDuplicates: boolean): string | null {
  if (originalStatus === "DUPLICATE") return "That report is itself a duplicate. Enter the original it points to.";
  if (originalStatus === "REJECTED") return "That report was rejected, so nobody will clean it. Choose another original.";
  if (hasDuplicates) return "Other reports are marked as duplicates of this one. Mark the other report as the duplicate instead.";
  return null;
}

/** Message sent to the citizen when their report reaches a status (FR-16). */
export function citizenMessageFor(status: ReportStatus, ref: string, note?: string | null): string | null {
  const suffix = note ? ` Note: ${note}` : "";
  switch (status) {
    case "APPROVED":
      return `Your report ${ref} has been accepted and will be assigned to a sanitation worker.`;
    case "ASSIGNED":
      return `Your report ${ref} has been assigned to a sanitation worker.`;
    case "IN_PROGRESS":
      return `Cleanup has started for your report ${ref}.`;
    case "COMPLETED":
      return `Cleanup for your report ${ref} has been completed. Thank you for reporting.`;
    case "REJECTED":
      return `Your report ${ref} could not be accepted.${suffix}`;
    case "DUPLICATE":
      return `Your report ${ref} was marked as a duplicate of an existing report.${suffix}`;
    case "REOPENED":
      return `Your report ${ref} has been reopened for further cleanup.${suffix}`;
    case "UNDER_REVIEW":
      return `Your report ${ref} is being reviewed.`;
    default:
      return null;
  }
}
