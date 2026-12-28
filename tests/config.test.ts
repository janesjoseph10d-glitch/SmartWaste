import { describe, expect, it } from "vitest";
import { missingSettings } from "@/lib/config";

const good = { DATABASE_URL: "postgresql://u:p@host:6543/postgres", SESSION_SECRET: "x".repeat(32) };

describe("settings the server needs", () => {
  it("accepts a complete set", () => expect(missingSettings(good)).toEqual([]));
  it("names everything that is absent", () => expect(missingSettings({})).toEqual(["DATABASE_URL", "SESSION_SECRET"]));
  it("refuses the old SQLite address", () => expect(missingSettings({ ...good, DATABASE_URL: "file:./dev.db" })).toEqual(["DATABASE_URL"]));
  it("refuses a short session secret", () => expect(missingSettings({ ...good, SESSION_SECRET: "short" })).toEqual(["SESSION_SECRET"]));
});
