import { PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sessionTtlSeconds } from "@/lib/auth/session";
import { fitWithin, isPhoto, photoBudget } from "@/lib/client/photos";
import { passwordStrength } from "@/lib/client/password-strength";
import { databaseProblem, maxUploadMb, positiveNumber } from "@/lib/config";
import { appBaseUrl, resetDelivery } from "@/lib/email";
import { bucketConfig, deleteObject, getObject, putObject } from "@/lib/object-storage";
import { fitText, scriptRuns, textWriter } from "@/lib/pdf-text";
import { byTaskStatus, duplicateProblem } from "@/lib/services/status-rules";
import { DEFAULT_SETTINGS, readSettings } from "@/lib/settings";
import { readImage, storeImage } from "@/lib/storage";
import { completionSchema, parsePageSize } from "@/lib/validation";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("numbers in the settings", () => {
  it.each(["8mb", "0", "-3", "NaN", "Infinity", "", "  ", undefined])("%s falls back to the default", (v) => expect(positiveNumber(v, 8)).toBe(8));
  it("keeps good values and applies the ceiling", () => {
    expect(positiveNumber(" 12 ", 8)).toBe(12);
    expect(positiveNumber("5000", 8, 100)).toBe(100);
  });
  it("never gives a broken upload limit or session", () => {
    vi.stubEnv("MAX_UPLOAD_MB", "8mb");
    vi.stubEnv("SESSION_TTL_HOURS", "abc");
    expect(maxUploadMb()).toBe(8);
    expect(sessionTtlSeconds()).toBe(8 * 3600);
    vi.stubEnv("SESSION_TTL_HOURS", "9999");
    expect(sessionTtlSeconds()).toBe(7 * 24 * 3600);
  });
});

it("recognises a direct Supabase address with digits in its name", () =>
  expect(databaseProblem("Please make sure your database server is running at `x`.", "postgresql://postgres:p@db.abc123def456.supabase.co:5432/postgres")).toBe("direct-address-used"));

it("falls back to 20 reports per page when the size is not usable", () =>
  expect(["50", "500", "0", "-4", "abc", "", null].map((v) => parsePageSize(v))).toEqual([50, 100, 20, 20, 20, 20, 20]));

it("puts active tasks above completed ones", () =>
  expect(["COMPLETED", "ASSIGNED", "IN_PROGRESS"].map((taskStatus) => ({ taskStatus })).sort(byTaskStatus).map((t) => t.taskStatus)).toEqual(["IN_PROGRESS", "ASSIGNED", "COMPLETED"]));

describe("completion note", () => {
  const ok = (completionNote: unknown) => completionSchema.safeParse({ completionNote }).success;
  it("allows 3 to 500 characters", () => expect([ok("ab"), ok("   "), ok("abc"), ok("x".repeat(500)), ok("x".repeat(501))]).toEqual([false, false, true, true, false]));
  it("counts a line break as one character, as the form does", () => expect(ok("x\r\n".repeat(250) + "")).toBe(true));
});

describe("choosing the original of a duplicate", () => {
  it("allows an ordinary report", () => expect(duplicateProblem("APPROVED", false)).toBeNull());
  it("refuses a rejected one, another duplicate, and a chain", () => {
    expect(duplicateProblem("REJECTED", false)).toMatch(/rejected/);
    expect(duplicateProblem("DUPLICATE", false)).toMatch(/itself a duplicate/);
    expect(duplicateProblem("APPROVED", true)).toMatch(/duplicates of this one/);
  });
});

it("loses only the damaged setting", () => {
  const rows = [
    { key: "aiConfidenceThreshold", value: "0.9" },
    { key: "dbscanEpsMeters", value: "{broken" },
    { key: "dbscanMinSamples", value: "-1" },
    { key: "constructor", value: "1" },
  ];
  expect(readSettings(rows)).toEqual({ ...DEFAULT_SETTINGS, aiConfidenceThreshold: 0.9 });
});

describe("photos in the browser", () => {
  it("accepts a gallery photo without a type, by its name", () => {
    expect([{ type: "", name: "IMG_1.JPG" }, { type: "", name: "1000012345" }, { type: "image/png", name: "a" }].every(isPhoto)).toBe(true);
    expect([{ type: "", name: "a.pdf" }, { type: "image/gif", name: "a.gif" }].some(isPhoto)).toBe(false);
  });
  it("keeps a whole request under the host's 4.5 MB", () => {
    for (const n of [1, 2, 3]) expect(photoBudget(n, 8) * n).toBeLessThan(4_500_000);
    expect(photoBudget(1, 2)).toBe(2 * 1024 * 1024);
  });
  it("shrinks without enlarging or going under the server's minimum", () => {
    expect(fitWithin(4000, 3000, 1920)).toEqual({ width: 1920, height: 1440 });
    expect(fitWithin(800, 600, 1920)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(8000, 400, 1920).height).toBeGreaterThanOrEqual(200);
  });
});

describe("delivering reset links", () => {
  const smtp = { SMTP_HOST: "smtp.example.com", SMTP_USER: "a@example.com" };
  it("never uses the console in production", () => {
    expect(resetDelivery({ NODE_ENV: "production", RESET_LINK_DELIVERY: "console" })).toBe("none");
    expect(resetDelivery({ NODE_ENV: "production", RESET_LINK_DELIVERY: "console", ...smtp })).toBe("email");
  });
  it("uses the console in development unless email is set up", () => {
    expect(resetDelivery({ NODE_ENV: "development" })).toBe("console");
    expect(resetDelivery({ NODE_ENV: "development", ...smtp })).toBe("email");
    expect(resetDelivery({ NODE_ENV: "development", RESET_LINK_DELIVERY: "console", ...smtp })).toBe("console");
  });
  it("builds links from the settings", () => {
    expect(appBaseUrl({ APP_BASE_URL: "https://a.example/" })).toBe("https://a.example");
    expect(appBaseUrl({ VERCEL_PROJECT_PRODUCTION_URL: "b.example" })).toBe("https://b.example");
  });
});

describe("Supabase Storage", () => {
  const b = { url: "https://x.supabase.co", key: "secret", name: "photos" };
  const answer = (status: number, body: unknown = {}) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  let calls: { method: string; url: string }[];
  const serve = (...answers: Response[]) => {
    calls = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ method: init.method ?? "GET", url });
      expect((init.headers as Record<string, string>).authorization).toBe("Bearer secret");
      return answers.shift()!;
    }));
  };
  beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));

  it("needs both settings", () => {
    expect(bucketConfig({ SUPABASE_URL: "https://x.supabase.co" })).toBeNull();
    expect(bucketConfig({ SUPABASE_URL: "https://x.supabase.co/", SUPABASE_SERVICE_ROLE_KEY: "k" })).toEqual({ url: "https://x.supabase.co", key: "k", name: "report-photos" });
  });
  it("finds the project from the database address", () => {
    const at = (DATABASE_URL: string) => bucketConfig({ DATABASE_URL, SUPABASE_SERVICE_ROLE_KEY: "k" })?.url;
    expect(at("postgresql://postgres.abc123:p#w@aws-0-eu-west-1.pooler.supabase.com:6543/postgres")).toBe("https://abc123.supabase.co");
    expect(at("postgresql://postgres:p@db.abc123.supabase.co:5432/postgres")).toBe("https://abc123.supabase.co");
    expect(at("postgresql://postgres:p@127.0.0.1:5432/sww")).toBeUndefined();
  });
  it("makes the private bucket with the first photo", async () => {
    serve(answer(400, { message: "Bucket not found" }), answer(200), answer(200));
    await putObject(b, "k.jpg", Buffer.from("x"), "image/jpeg");
    expect(calls.map((c) => c.method + c.url.split("/v1/")[1])).toEqual(["POSTobject/photos/k.jpg", "POSTbucket", "POSTobject/photos/k.jpg"]);
  });
  it("tells a missing photo from a failure", async () => {
    serve(answer(400, { error: "not_found", message: "Object not found" }), answer(400, { statusCode: "403", message: "Invalid Compact JWS" }), answer(200, "bytes"));
    expect(await getObject(b, "k.jpg")).toBeNull();
    await expect(getObject(b, "k.jpg")).rejects.toMatchObject({ status: 503, details: { reason: "key-refused" } });
    expect((await getObject(b, "k.jpg"))?.toString()).toBe("bytes");
  });
  it("reads again after a hiccup, and says why when it keeps failing", async () => {
    serve(answer(544, { message: "timed out" }), answer(200, "bytes"));
    expect((await getObject(b, "k.jpg"))?.toString()).toBe("bytes");
    expect(calls[0]?.url).toBe("https://x.supabase.co/storage/v1/object/authenticated/photos/k.jpg");
    serve(answer(500), answer(400, { message: "Bucket not found" }));
    await expect(getObject(b, "k.jpg")).rejects.toMatchObject({ details: { reason: "bucket-missing" } });
  });
  it("copes with settings that were pasted untidily", async () => {
    const conf = (SUPABASE_URL: string, SUPABASE_SERVICE_ROLE_KEY = "k") => bucketConfig({ SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY });
    expect(conf("x.supabase.co/rest/v1/")?.url).toBe("https://x.supabase.co");
    expect(conf('"https://x.supabase.co"', ' "sb_secret_a\nb" ')).toMatchObject({ url: "https://x.supabase.co", key: "sb_secret_ab" });
    serve();
    await expect(getObject({ ...b, key: "sb_secret_••••" }, "k.jpg")).rejects.toMatchObject({ details: { reason: "key-malformed" } });
    expect(calls).toEqual([]);
  });
  it("does not mind deleting twice", async () => {
    serve(answer(400, { message: "Object not found" }));
    await expect(deleteObject(b, "k.jpg")).resolves.toBeUndefined();
  });
  it("refuses uploads on Vercel until the bucket is set up", async () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("SUPABASE_URL", "");
    await expect(storeImage(new File(["x"], "a.jpg"), "photo")).rejects.toMatchObject({ status: 503 });
  });
  it("says that the key is missing, not the photo, when the database is online", async () => {
    const key = `abc-${"0".repeat(32)}.jpg`;
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("STORAGE_DIR", "storage/none");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("DATABASE_URL", "postgresql://postgres.abc123:p@aws-0-eu-west-1.pooler.supabase.com:6543/postgres");
    await expect(readImage(key)).rejects.toMatchObject({ status: 503, code: "NOT_CONFIGURED" });
    await expect(storeImage(new File(["x"], "a.jpg"), "photo")).rejects.toMatchObject({ status: 503, code: "NOT_CONFIGURED" });
    vi.stubEnv("DATABASE_URL", "postgresql://postgres:p@127.0.0.1:5432/sww");
    expect(await readImage(key)).toBeNull();
  });
  it("still refuses files that are not photos, whatever they claim", async () => {
    vi.stubEnv("SUPABASE_URL", b.url);
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", b.key);
    serve();
    await expect(storeImage(new File(["<html>".repeat(100)], "a.jpg", { type: "image/jpeg" }), "photo")).rejects.toMatchObject({ status: 400 });
    await expect(readImage("../.env")).rejects.toBeTruthy();
    expect(calls).toEqual([]);
  });
});

describe("text in the PDF", () => {
  const width = (s: string) => s.length;
  it("separates Malayalam from Latin text", () =>
    expect(scriptRuns("Ward കൊച്ചി 1")).toEqual([{ text: "Ward ", malayalam: false }, { text: "കൊച്ചി", malayalam: true }, { text: " 1", malayalam: false }]));
  it("shortens only what does not fit", () => {
    expect(fitText("Fort Kochi", 10, width)).toBe("Fort Kochi");
    expect(fitText("Fort Kochi West", 10, width)).toBe("Fort Koch…");
  });
  it("can draw any mix of letters", async () => {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage();
    const write = await textWriter(pdf);
    const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i));
    const letters = range(0xd15, 0xd39);
    const signs = [...range(0xd3e, 0xd44), ...range(0xd46, 0xd48), ...range(0xd4a, 0xd4d), "\u0d57", "\u0d02", "\u0d03", ""];
    for (const a of letters) await write(page, letters.map((b, i) => `${a}\u0d4d${b}${signs[i % signs.length]} ${a}${signs[i % signs.length]}`).join(" "), 10, 10, { size: 9 });
    await write(page, `${range(0xd00, 0xd7f).join("")} \u200d\u200c – é ₹ 中 😀 \n\t`, 10, 10, { size: 9, bold: true, maxWidth: 400 });
    expect((await pdf.save()).length).toBeGreaterThan(1000);
  }, 20_000);
  it("does not cut a letter from its vowel sign", () => expect(fitText("കൊകൊകൊ", 4, width)).toBe("കൊ…"));
});

describe("bars under a password", () => {
  it.each([["", 0], ["abc", 0], ["abcd", 1], ["abcdefgh", 2], ["abcdefg1", 3], ["aaaaaaaaaaa1", 3], ["Sunset-Loft-24", 4]])("%s lights %i", (password, bars) => expect(passwordStrength(password)).toBe(bars));
});
