import { describe, expect, it } from "vitest";
import { createReportSchema, parseFilters, registerSchema, reviewSchema } from "@/lib/validation";

describe("report form validation", () => {
  const base = { latitude: 9.98, longitude: 76.3, locationSource: "GPS" as const, categoryId: null };
  it("accepts a minimal report (category 'Not sure')", () => {
    expect(createReportSchema.safeParse(base).success).toBe(true);
  });
  it("rejects missing or out-of-range location", () => {
    expect(createReportSchema.safeParse({ ...base, latitude: undefined }).success).toBe(false);
    expect(createReportSchema.safeParse({ ...base, longitude: 200 }).success).toBe(false);
  });
  it("limits description length", () => {
    expect(createReportSchema.safeParse({ ...base, description: "x".repeat(1001) }).success).toBe(false);
  });
});

describe("review validation", () => {
  it("requires a reason to reject", () => {
    expect(reviewSchema.safeParse({ decision: "REJECTED" }).success).toBe(false);
    expect(reviewSchema.safeParse({ decision: "REJECTED", note: "Not public land" }).success).toBe(true);
  });
  it("requires the original reference for duplicates", () => {
    expect(reviewSchema.safeParse({ decision: "DUPLICATE", note: "Same pile" }).success).toBe(false);
  });
});

describe("registration", () => {
  it("enforces password strength and normalises email", () => {
    expect(registerSchema.safeParse({ name: "A B", email: "a@b.co", password: "short" }).success).toBe(false);
    const ok = registerSchema.safeParse({ name: "Asha", email: "  Asha@Example.COM ", password: "abcdefg1" });
    expect(ok.success && ok.data.email).toBe("asha@example.com");
  });
});

describe("dashboard filters", () => {
  it("drops invalid values instead of failing", () => {
    expect(parseFilters({ status: "BOGUS" })).toEqual({});
  });
  it("accepts a comma-separated status group and rejects unknown members", () => {
    expect(parseFilters({ status: "SUBMITTED,UNDER_REVIEW" })).toEqual({ status: "SUBMITTED,UNDER_REVIEW" });
    expect(parseFilters({ status: "SUBMITTED,NOPE" })).toEqual({});
  });
  it("parses valid filters from query params", () => {
    expect(parseFilters(new URLSearchParams("from=2026-01-01&wardId=3&categoryId=0"))).toEqual({ from: "2026-01-01", wardId: 3, categoryId: 0 });
  });
});

describe("report filters", () => {
  it("turns a status group into an IN clause", async () => {
    const { reportWhere } = await import("@/lib/services/filters");
    expect(reportWhere({ status: "ASSIGNED,IN_PROGRESS" }).status).toEqual({ in: ["ASSIGNED", "IN_PROGRESS"] });
    expect(reportWhere({ status: "COMPLETED" }).status).toBe("COMPLETED");
  });
});
