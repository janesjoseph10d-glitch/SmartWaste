import { describe, expect, it } from "vitest";
import { addDays, dayEnd, dayStart, indiaDay, isCalendarDay } from "@/lib/dates";
import { literal, reportWhere } from "@/lib/services/filters";
import { settingsSchema, DEFAULT_SETTINGS } from "@/lib/settings";
import { aiCorrectionSchema, createReportSchema, hotspotRunSchema, parseFilters, parsePage, reportPatchSchema, storable, toRowId, userUpdateSchema } from "@/lib/validation";

describe("India calendar days", () => {
  it("uses the Indian date after midnight, when it is still yesterday in UTC", () => {
    expect(indiaDay(new Date("2026-12-23T19:00:00Z"))).toBe("2026-12-24");
    expect(indiaDay(new Date("2026-12-23T18:29:00Z"))).toBe("2026-12-23");
  });
  it("bounds a day in India time on any server", () => {
    expect(dayStart("2026-12-24").toISOString()).toBe("2026-12-23T18:30:00.000Z");
    expect(dayEnd("2026-12-24").toISOString()).toBe("2026-12-24T18:29:59.999Z");
    expect(reportWhere({ from: "2026-12-24" }).createdAt).toEqual({ gte: dayStart("2026-12-24") });
  });
  it("adds days across months and leap years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
  });
  it("knows which dates exist", () => {
    expect(isCalendarDay("2028-02-29")).toBe(true);
    for (const v of ["0000-01-01", "2026-02-31", "2026-13-01", "2026-1-1", "x"]) expect(isCalendarDay(v)).toBe(false);
  });
});

describe("values typed into the address bar", () => {
  it("drops only the wrong filter and keeps the rest", () => {
    expect(parseFilters({ status: "COMPLETED", wardId: "abc", from: "2026-02-31" })).toEqual({ status: "COMPLETED" });
  });
  it("always gives a usable page number", () => {
    expect(["3", "1.9", "0", "-4", "x", "1e400", undefined, ["2", "9"]].map(parsePage)).toEqual([3, 1, 1, 1, 1, 1_000_000, 1, 2]);
  });
});

describe("input that used to be mishandled", () => {
  it("accepts a rough network location", () => {
    expect(createReportSchema.safeParse({ latitude: 9.98, longitude: 76.3, locationSource: "GPS", categoryId: null, locationAccuracy: 250_000 }).success).toBe(true);
  });
  it("rejects impossible dates, empty priorities and empty corrections", () => {
    expect(hotspotRunSchema.safeParse({ from: "2026-99-99" }).success).toBe(false);
    expect(reportPatchSchema.safeParse({ priority: "" }).success).toBe(false);
    expect(aiCorrectionSchema.safeParse({}).success).toBe(false);
  });
  it("rejects repeated priority levels", () => {
    expect(settingsSchema.safeParse({ ...DEFAULT_SETTINGS, priorities: ["LOW", "LOW"] }).success).toBe(false);
  });
});

describe("messages on admin forms", () => {
  const reasons = (v: unknown) => settingsSchema.partial().safeParse(v).error?.issues.map((i) => [i.path[0], i.message]);
  it("refuses a blank setting instead of saving 0", () => {
    expect(reasons({ aiConfidenceThreshold: null })).toEqual([["aiConfidenceThreshold", "Enter a percentage from 0 to 100."]]);
    expect(reasons({ dbscanEpsMeters: null })).toEqual([["dbscanEpsMeters", "Enter a number from 10 to 5000."]]);
    expect(settingsSchema.safeParse(DEFAULT_SETTINGS).success).toBe(true);
  });
  it("says what is wrong in plain words", () => {
    expect(reasons({ priorities: ["LOW", "TOP 1"] })?.[0]).toEqual(["priorities", "Use CAPITAL letters/underscores"]);
    expect(hotspotRunSchema.safeParse({ epsMeters: 1 }).error?.issues[0].message).toBe("Use 10 to 5000 metres.");
  });
});

describe("clearing a phone number", () => {
  it("keeps a blank phone apart from one that was not sent", () => {
    expect("phone" in userUpdateSchema.parse({ phone: "" })).toBe(true);
    expect("phone" in userUpdateSchema.parse({ name: "Asha" })).toBe(false);
  });
});

describe("values PostgreSQL refuses", () => {
  it("treats an id above the database limit as no id", () => {
    expect([1, "7", 2_147_483_647, 2_147_483_648, "3000000000", 0, -1, 1.5, "x", undefined].map(toRowId)).toEqual([1, 7, 2_147_483_647, null, null, null, null, null, null, null]);
    expect(parseFilters({ wardId: "3000000000", categoryId: "3000000000", status: "COMPLETED" })).toEqual({ status: "COMPLETED" });
    expect(reportPatchSchema.safeParse({ wardId: 3_000_000_000 }).success).toBe(false);
  });
  it("removes NUL characters and halves of an emoji, and keeps the rest", () => {
    expect(storable("a\u0000b")).toBe("ab");
    expect(storable("cut \ud83d")).toBe("cut \ufffd");
    expect(storable("മാലിന്യം 🗑️")).toBe("മാലിന്യം 🗑️");
    expect(parseFilters({ q: "\u0000", status: "COMPLETED" })).toEqual({ status: "COMPLETED" });
  });
  it("searches for % and _ as ordinary characters", () => {
    expect(literal("50%_a\\b")).toBe("50\\%\\_a\\\\b");
    expect(JSON.stringify(reportWhere({ q: "_" }).OR)).toContain("\\\\_");
  });
});
