import type { ReportStatus, Role } from "@/lib/constants";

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
