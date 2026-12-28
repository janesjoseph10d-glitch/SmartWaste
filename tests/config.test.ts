import { describe, expect, it } from "vitest";
import { databaseProblem, missingSettings } from "@/lib/config";

const good = { DATABASE_URL: "postgresql://u:p@host:6543/postgres", SESSION_SECRET: "x".repeat(32) };

describe("settings the server needs", () => {
  it("accepts a complete set", () => expect(missingSettings(good)).toEqual([]));
  it("names everything that is absent", () => expect(missingSettings({})).toEqual(["DATABASE_URL", "SESSION_SECRET"]));
  it("refuses the old SQLite address", () => expect(missingSettings({ ...good, DATABASE_URL: "file:./dev.db" })).toEqual(["DATABASE_URL"]));
  it("refuses a short session secret", () => expect(missingSettings({ ...good, SESSION_SECRET: "short" })).toEqual(["SESSION_SECRET"]));
  it("refuses the values from .env.example", () =>
    expect(
      missingSettings({
        DATABASE_URL: "postgresql://postgres.PROJECT_REF:PASSWORD@REGION.pooler.supabase.com:5432/postgres",
        SESSION_SECRET: "change-me-to-a-long-random-string-of-48-characters",
      }),
    ).toEqual(["DATABASE_URL", "SESSION_SECRET"]));
});

describe("naming a database problem", () => {
  const pooled = "postgresql://postgres.abc:p@aws-0-eu-west-1.pooler.supabase.com:6543/postgres";
  it.each([
    ["Error parsing connection string: invalid port number in database URL.", pooled, "address-malformed"],
    ["FATAL: (ENOTFOUND) tenant/user postgres.abc not found", pooled, "project-or-region-wrong"],
    ["Please make sure your database server is running at `x`.", "postgresql://postgres:p@db.abc.supabase.co:5432/postgres", "direct-address-used"],
    ["Please make sure to provide valid database credentials", pooled, "password-wrong"],
    ["Please make sure your database server is running at `x`.", pooled, "unreachable"],
  ])("%s", (message, url, reason) => expect(databaseProblem(message, url)).toBe(reason));
});
