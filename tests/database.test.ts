import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// These need a real PostgreSQL. They run only when TEST_DATABASE_URL points to a migrated and seeded
// database on this computer, and never use the address in .env.
const local = vi.hoisted(() => {
  const url = process.env.TEST_DATABASE_URL ?? "";
  const ok = /^postgres(ql)?:\/\/[^/]*@(localhost|127\.0\.0\.1)[:/]/.test(url);
  process.env.DATABASE_URL = ok ? url : "postgresql://none:none@127.0.0.1:1/none";
  return ok;
});

import { prisma } from "@/lib/db";
import { indiaDay } from "@/lib/dates";
import { checkRateLimit, resetRateLimit } from "@/lib/rate-limit";
import { getSummary, wardSummary } from "@/lib/services/analytics-service";
import { wardReportCsv, wardReportPdf } from "@/lib/services/export-service";
import { reportWhere, reportWhereSql } from "@/lib/services/filters";
import { unreadCount } from "@/lib/services/notification-service";
import { assignReport, generateReference, listWorkerTasks, reopenReport, reviewReport, updateReportFields } from "@/lib/services/report-service";
import { changeStamp } from "@/lib/services/update-service";
import type { Filters } from "@/lib/validation";

describe.skipIf(!local)("with a database", () => {
  type User = Parameters<typeof listWorkerTasks>[0];
  let admin: User, worker: User, citizen: User;
  const made: number[] = [];
  const report = async (status = "SUBMITTED") => {
    const r = await prisma.report.create({ data: { referenceNo: generateReference(), citizenId: citizen.id, latitude: 9.98, longitude: 76.3, locationSource: "GPS", status } });
    made.push(r.id);
    return r;
  };
  beforeAll(async () => {
    const find = async (email: string) => (await prisma.user.findUniqueOrThrow({ where: { email } })) as unknown as User;
    [admin, worker, citizen] = await Promise.all([find("admin@sww.local"), find("worker1@sww.local"), find("citizen1@sww.local")]);
  });
  afterAll(async () => {
    const reportId = { in: made };
    await prisma.task.deleteMany({ where: { reportId } });
    await prisma.statusHistory.deleteMany({ where: { reportId } });
    await prisma.notification.deleteMany({ where: { reportId } });
    await prisma.report.updateMany({ where: { id: reportId }, data: { duplicateOfId: null } });
    await prisma.report.deleteMany({ where: { id: reportId } });
    await prisma.$disconnect();
  });

  it("counts requests together, even at the same moment, and forgets them after the window", async () => {
    const key = `test-${Math.random()}`;
    const tries = await Promise.allSettled(Array.from({ length: 12 }, () => checkRateLimit(key, 5, 1500)));
    expect(tries.filter((t) => t.status === "fulfilled")).toHaveLength(5);
    await expect(checkRateLimit(key, 5, 1500)).rejects.toMatchObject({ status: 429 });
    await new Promise((r) => setTimeout(r, 1600));
    await expect(checkRateLimit(key, 1, 60_000)).resolves.toBeUndefined();
    await expect(checkRateLimit(key, 1, 60_000)).rejects.toMatchObject({ status: 429 });
    await resetRateLimit(key);
    await expect(checkRateLimit(key, 1, 60_000)).resolves.toBeUndefined();
  });

  it("allows one task under way per report, through a reopening too", async () => {
    const r = await report();
    await reviewReport(admin, r.id, { decision: "APPROVED" });
    const assign = () => assignReport(admin, r.id, { workerId: worker.id } as Parameters<typeof assignReport>[2]);
    await assign();
    const row = { reportId: r.id, workerId: worker.id, assignedBy: admin.id } as unknown as Parameters<typeof prisma.task.create>[0]["data"];
    await expect(prisma.task.create({ data: row })).rejects.toMatchObject({ code: "P2002" });
    await prisma.task.updateMany({ where: { reportId: r.id }, data: { taskStatus: "COMPLETED" } });
    await prisma.report.update({ where: { id: r.id }, data: { status: "COMPLETED" } });
    await reopenReport(admin, r.id, "Still dirty");
    await assign();
    expect(await prisma.task.count({ where: { reportId: r.id, taskStatus: { in: ["ASSIGNED", "IN_PROGRESS"] }, isCurrent: true } })).toBe(1);
  });

  it("refuses duplicate chains and rejected originals", async () => {
    const [a, b, c, bad] = [await report(), await report(), await report(), await report("REJECTED")];
    const mark = (id: number, original: string) => reviewReport(admin, id, { decision: "DUPLICATE", duplicateOfReference: original, note: "Same spot" });
    await mark(a.id, b.referenceNo);
    await expect(mark(b.id, c.referenceNo)).rejects.toMatchObject({ status: 400 });
    await expect(mark(c.id, a.referenceNo)).rejects.toMatchObject({ status: 400 });
    await expect(mark(c.id, bad.referenceNo)).rejects.toMatchObject({ status: 400 });
  });

  it("refuses to reject a report while others are duplicates of it", async () => {
    const [copy, original] = [await report(), await report()];
    const reject = () => reviewReport(admin, original.id, { decision: "REJECTED", note: "Not waste" });
    await reviewReport(admin, copy.id, { decision: "DUPLICATE", duplicateOfReference: original.referenceNo, note: "Same spot" });
    await expect(reject()).rejects.toMatchObject({ status: 400, message: expect.stringContaining(copy.referenceNo) });
    await reviewReport(admin, copy.id, { decision: "UNDER_REVIEW", note: "Look again" });
    await expect(reject()).resolves.toMatchObject({ status: "REJECTED" });
  });

  it("lists active tasks first", async () => {
    const order = (await listWorkerTasks(worker, "ALL")).map((t) => t.taskStatus);
    expect(order.indexOf("COMPLETED")).toBeGreaterThan(-1);
    expect(order.lastIndexOf("IN_PROGRESS")).toBeLessThan(order.indexOf("COMPLETED"));
    expect(order.lastIndexOf("ASSIGNED")).toBeLessThan(order.indexOf("COMPLETED"));
  });

  it("filters the same way in SQL as through Prisma", async () => {
    const [ward, cat, some] = await Promise.all([prisma.ward.findFirstOrThrow(), prisma.wasteCategory.findFirstOrThrow(), prisma.report.findFirstOrThrow({ where: { addressText: { not: null } } })]);
    const day = indiaDay(some.createdAt);
    const cases: Filters[] = [{}, { from: day }, { to: day }, { from: day, to: day }, { wardId: ward.id }, { categoryId: cat.id }, { categoryId: 0 }, { status: "SUBMITTED,APPROVED" }, { priority: "HIGH" }, { q: "sample" }, { q: "100%_" }, { q: some.referenceNo.toLowerCase() }] as Filters[];
    for (const f of cases) {
      const [{ n }] = await prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM reports WHERE ${reportWhereSql(f)}`;
      expect([f, n]).toEqual([f, await prisma.report.count({ where: reportWhere(f) })]);
    }
  });

  it("counts the daily trend by Indian day", async () => {
    const want = new Map<string, number>();
    for (const r of await prisma.report.findMany({ where: { deletedAt: null }, select: { createdAt: true } })) want.set(indiaDay(r.createdAt), (want.get(indiaDay(r.createdAt)) ?? 0) + 1);
    const { trend } = await getSummary({});
    const got = (trend as Record<string, unknown>[]).map((t) => [Object.values(t).find((v) => typeof v === "string"), Object.values(t).find((v) => typeof v === "number")]).filter(([, n]) => n);
    expect(got).toEqual([...want].sort());
  });

  it("exports only the filtered ward, with Malayalam and very long names", async () => {
    const ward = await prisma.ward.create({ data: { wardCode: `T-${Date.now() % 100000}`, wardName: "ഫോർട്ട് കൊച്ചി പടിഞ്ഞാറ് വാർഡ് — a very long ward name that cannot fit in its column" } });
    try {
      expect((await wardSummary({ wardId: ward.id })).rows).toHaveLength(1);
      expect((await wardSummary({})).rows.length).toBeGreaterThan(5);
      const csv = await wardReportCsv({ wardId: ward.id });
      expect(csv).toContain("ഫോർട്ട് കൊച്ചി");
      expect(csv).not.toContain("Mattancherry");
      const pdf = await wardReportPdf({});
      expect(Buffer.from(pdf).subarray(0, 5).toString()).toBe("%PDF-");
      if (process.env.PDF_OUT) (await import("node:fs")).writeFileSync(process.env.PDF_OUT, pdf);
    } finally {
      await prisma.ward.delete({ where: { id: ward.id } });
    }
  });

  it("puts a moved report in the ward of its new place, and logs the move", async () => {
    const wards = await prisma.ward.findMany({ where: { isActive: true, centerLat: { not: null }, centerLng: { not: null } } });
    const r = await report();
    const target = wards.find((w) => w.id !== r.wardId)!;
    await updateReportFields(admin, r.id, { latitude: target.centerLat!, longitude: target.centerLng! });
    expect(await prisma.report.findUniqueOrThrow({ where: { id: r.id } })).toMatchObject({ latitude: target.centerLat, longitude: target.centerLng, wardId: target.id, locationSource: "MAP_PIN", locationAccuracy: null });
    const log = await prisma.auditLog.findFirstOrThrow({ where: { action: "report.update", entityId: String(r.id) }, orderBy: { id: "desc" } });
    expect(JSON.stringify(log)).toContain(String(target.centerLat));
  });

  it("changes the stamp when there is something new, and only then", async () => {
    for (const user of [admin, worker, citizen]) {
      const before = await changeStamp(user);
      expect(await changeStamp(user)).toBe(before);
      const n = await prisma.notification.create({ data: { userId: user.id, message: "test" } });
      expect(await changeStamp(user)).not.toBe(before);
      await prisma.notification.delete({ where: { id: n.id } });
      expect(await changeStamp(user)).toBe(before);
    }
  });

  it("counts a report's unread notifications as one", async () => {
    const before = await unreadCount(citizen.id);
    const { id: reportId } = await prisma.report.findFirstOrThrow({ where: { notifications: { none: { userId: citizen.id, readAt: null } } }, select: { id: true } });
    const made = await Promise.all([reportId, reportId, null, null].map((r) => prisma.notification.create({ data: { userId: citizen.id, reportId: r, message: "test" } })));
    try {
      expect(await unreadCount(citizen.id)).toBe(before + 3);
    } finally {
      await prisma.notification.deleteMany({ where: { id: { in: made.map((n) => n.id) } } });
    }
  });

  it("survives the database closing its connections", async () => {
    await prisma.$executeRaw`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE pid <> pg_backend_pid() AND datname = current_database() AND application_name = current_setting('application_name')`;
    await expect(changeStamp(admin)).resolves.toBeTypeOf("string");
    await expect(checkRateLimit(`test-${Math.random()}`, 5, 1000)).resolves.toBeUndefined();
  });
});
