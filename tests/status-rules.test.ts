import { describe, expect, it } from "vitest";
import { canTransition, citizenMessageFor, nextStatuses } from "@/lib/services/status-rules";

describe("status transitions (SRS §10.3)", () => {
  it("lets admins review submitted reports", () => {
    expect(canTransition("SUBMITTED", "APPROVED", "ADMIN")).toBe(true);
    expect(canTransition("SUBMITTED", "REJECTED", "ADMIN")).toBe(true);
    expect(canTransition("SUBMITTED", "DUPLICATE", "ADMIN")).toBe(true);
  });

  it("never lets a worker approve or reject", () => {
    expect(canTransition("SUBMITTED", "APPROVED", "WORKER")).toBe(false);
    expect(canTransition("UNDER_REVIEW", "REJECTED", "WORKER")).toBe(false);
  });

  it("never lets a citizen mark a report completed", () => {
    expect(canTransition("IN_PROGRESS", "COMPLETED", "CITIZEN")).toBe(false);
  });

  it("requires a worker to start before completing", () => {
    expect(canTransition("ASSIGNED", "COMPLETED", "WORKER")).toBe(false);
    expect(canTransition("ASSIGNED", "IN_PROGRESS", "WORKER")).toBe(true);
    expect(canTransition("IN_PROGRESS", "COMPLETED", "WORKER")).toBe(true);
  });

  it("cannot skip review straight to assignment", () => {
    expect(canTransition("SUBMITTED", "ASSIGNED", "ADMIN")).toBe(false);
  });

  it("allows reassignment and reopening by admins only", () => {
    expect(canTransition("ASSIGNED", "ASSIGNED", "ADMIN")).toBe(true);
    expect(canTransition("IN_PROGRESS", "ASSIGNED", "ADMIN")).toBe(true);
    expect(canTransition("COMPLETED", "REOPENED", "ADMIN")).toBe(true);
    expect(canTransition("COMPLETED", "REOPENED", "CITIZEN")).toBe(false);
  });

  it("lists the admin's next steps for a completed report", () => {
    expect(nextStatuses("COMPLETED", "ADMIN")).toEqual(["REOPENED"]);
  });

  it("produces a citizen message that names the reference", () => {
    const m = citizenMessageFor("COMPLETED", "SWW-1");
    expect(m).toContain("SWW-1");
  });
});
