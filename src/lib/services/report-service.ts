import "server-only";
import { randomInt } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma, type Tx } from "@/lib/db";
import { audit } from "@/lib/audit";
import type { CurrentUser } from "@/lib/auth/current-user";
import { type ReportStatus, type Role, isReportStatus } from "@/lib/constants";
import { dayEnd, indiaDay } from "@/lib/dates";
import { AppError, badRequest, conflict, forbidden, notFound } from "@/lib/errors";
import { boundingBox, haversineMeters } from "@/lib/geo/haversine";
import { getSettings } from "@/lib/settings";
import { deleteImage, storeImage, type StoredImage } from "@/lib/storage";
import { completionSchema, storable, type Filters } from "@/lib/validation";
import { reportWhere } from "./filters";
import { notify } from "./notification-service";
import { byTaskStatus, citizenMessageFor, duplicateProblem, findTransition } from "./status-rules";

// ---------------------------------------------------------------------------
// Reference numbers (FR-08): SWW-YYMMDD-XXXXX, random suffix so they are not guessable.
// ---------------------------------------------------------------------------
const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function generateReference(now = new Date()): string {
  const ymd = indiaDay(now).slice(2).replace(/-/g, "");
  let suffix = "";
  for (let i = 0; i < 6; i++) suffix += REF_ALPHABET[randomInt(REF_ALPHABET.length)];
  return `SWW-${ymd}-${suffix}`;
}

/** Assigns the nearest configured ward centre within 5 km (sample wards are approximate). */
export async function nearestWardId(lat: number, lng: number, tx: Tx = prisma): Promise<number | null> {
  const wards = await tx.ward.findMany({ where: { isActive: true, centerLat: { not: null }, centerLng: { not: null } } });
  let best: { id: number; d: number } | null = null;
  for (const w of wards) {
    const d = haversineMeters({ lat, lng }, { lat: w.centerLat!, lng: w.centerLng! });
    if (d <= 5000 && (!best || d < best.d)) best = { id: w.id, d };
  }
  return best?.id ?? null;
}

/**
 * Makes other saves on the same report wait until this one is finished. Call it first in a
 * transaction and read afterwards: PostgreSQL runs transactions side by side, so without it two
 * people could each change what the other has just read.
 */
async function lockReports(tx: Tx, ...ids: number[]) {
  // Always in id order, so two saves that need the same two reports cannot block each other.
  await tx.$queryRaw`SELECT id FROM reports WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`;
}

// ---------------------------------------------------------------------------
// Central status transition (SRS §10.3). Every transition is validated, applied with an
// optimistic check on the current status, and recorded in status_history + audit_logs.
// ---------------------------------------------------------------------------
export async function transitionStatus(
  tx: Tx,
  args: { reportId: number; to: ReportStatus; actor: CurrentUser; note?: string | null; data?: Prisma.ReportUncheckedUpdateManyInput },
) {
  const report = await tx.report.findUnique({ where: { id: args.reportId } });
  if (!report || report.deletedAt) throw notFound("Report not found.");
  const from = report.status as ReportStatus;
  const rule = findTransition(from, args.to, args.actor.role);
  if (!rule) throw conflict(`A report cannot move from ${from} to ${args.to} by ${args.actor.role.toLowerCase()}.`);
  if (rule.requiresNote && !args.note?.trim()) throw badRequest("A reason is required for this change.", { note: "A reason is required." });

  const updated = await tx.report.updateMany({
    where: { id: report.id, status: from },
    // Any change brings a cleared report back to its citizen, e.g. when staff reopen it.
    data: { ...args.data, status: args.to, citizenClearedAt: null },
  });
  if (updated.count !== 1) throw conflict("This report was changed by someone else. Refresh and try again.");

  await tx.statusHistory.create({
    data: { reportId: report.id, oldStatus: from, newStatus: args.to, changedBy: args.actor.id, note: args.note ?? null },
  });
  const msg = citizenMessageFor(args.to, report.referenceNo, args.note);
  if (msg && from !== args.to) await notify(report.citizenId, msg, report.id, tx);
  await audit(args.actor.id, `report.status.${args.to.toLowerCase()}`, "report", report.id, { from, to: args.to }, tx);
  return { ...report, status: args.to };
}

// ---------------------------------------------------------------------------
// Create (FR-04..FR-08, §10.1)
// ---------------------------------------------------------------------------
export type CreateReportInput = {
  latitude: number;
  longitude: number;
  locationSource: "GPS" | "MAP_PIN";
  locationAccuracy?: number;
  categoryId: number | null;
  description?: string;
  addressText?: string;
  severity?: string;
};

export async function createReport(user: CurrentUser, input: CreateReportInput, photos: File[]) {
  if (user.role !== "CITIZEN") throw forbidden("Only citizens can submit reports.");
  if (photos.length < 1) throw badRequest("Add at least one photo of the waste.", { photos: "At least one photo is required." });
  if (photos.length > 3) throw badRequest("You can attach up to 3 photos.", { photos: "Maximum 3 photos." });
  if (input.categoryId) {
    const cat = await prisma.wasteCategory.findFirst({ where: { id: input.categoryId, isActive: true } });
    if (!cat) throw badRequest("Choose a valid category.", { categoryId: "Invalid category." });
  }

  // Validate & store all photos first; if anything fails, remove what was written.
  const stored: StoredImage[] = [];
  try {
    for (const [i, f] of photos.entries()) stored.push(await storeImage(f, photos.length > 1 ? `Photo ${i + 1}` : "Photo"));
  } catch (e) {
    await Promise.all(stored.map((s) => deleteImage(s.fileKey)));
    if (e instanceof AppError && e.status === 400) e.details = { photos: e.message };
    throw e;
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const wardId = await nearestWardId(input.latitude, input.longitude, tx);
      let referenceNo = generateReference();
      while (await tx.report.findUnique({ where: { referenceNo } })) referenceNo = generateReference();
      const report = await tx.report.create({
        data: {
          referenceNo,
          citizenId: user.id,
          categoryId: input.categoryId,
          description: input.description || null,
          latitude: input.latitude,
          longitude: input.longitude,
          locationSource: input.locationSource,
          locationAccuracy: input.locationAccuracy ?? null,
          addressText: input.addressText || null,
          severityReported: input.severity ?? null,
          wardId,
          status: "SUBMITTED",
          images: {
            create: stored.map((s) => ({ ...s, imageType: "REPORT", uploadedBy: user.id })),
          },
        },
      });
      await tx.statusHistory.create({
        data: { reportId: report.id, oldStatus: null, newStatus: "SUBMITTED", changedBy: user.id, note: "Report submitted" },
      });
      await notify(user.id, `Your report ${referenceNo} was received. We will review it shortly.`, report.id, tx);
      // Tell the corporation's admins there is a new report waiting for review.
      const admins = await tx.user.findMany({ where: { role: "ADMIN", isActive: true }, select: { id: true } });
      if (admins.length) {
        await tx.notification.createMany({
          data: admins.map((a) => ({ userId: a.id, reportId: report.id, message: `New report ${referenceNo} is waiting for review.`, channel: "IN_APP" })),
        });
      }
      await audit(user.id, "report.create", "report", report.id, { referenceNo }, tx);
      return report;
    });
  } catch (e) {
    await Promise.all(stored.map((s) => deleteImage(s.fileKey)));
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Read with ownership / assignment checks (AC-03: IDOR protection)
// ---------------------------------------------------------------------------
export async function assertCanViewReport(user: CurrentUser, reportId: number) {
  const report = await prisma.report.findFirst({ where: { id: reportId, deletedAt: null }, select: { id: true, citizenId: true } });
  if (!report) throw notFound("Report not found.");
  if (user.role === "ADMIN") return;
  if (user.role === "CITIZEN" && report.citizenId === user.id) return;
  if (user.role === "WORKER") {
    const task = await prisma.task.findFirst({ where: { reportId, workerId: user.id } });
    if (task) return;
  }
  throw forbidden("You do not have access to this report.");
}

const detailInclude = {
  category: true,
  ward: true,
  citizen: { select: { id: true, name: true, phone: true, email: true } },
  images: { orderBy: { id: "asc" as const } },
  predictions: { orderBy: { id: "desc" as const } },
  tasks: {
    orderBy: { id: "desc" as const },
    include: { worker: { select: { id: true, name: true } }, assigner: { select: { id: true, name: true } } },
  },
  statusHistory: { orderBy: { id: "asc" as const }, include: { actor: { select: { id: true, name: true, role: true } } } },
  duplicateOf: { select: { id: true, referenceNo: true } },
} satisfies Prisma.ReportInclude;

export type ReportDetail = Prisma.ReportGetPayload<{ include: typeof detailInclude }>;

/** Returns the report shaped for the viewer's role — citizens never see other people's data or internal staff names. */
export async function getReportForUser(user: CurrentUser, reportId: number) {
  // Same rules as assertCanViewReport, checked on the loaded report to save two trips to the database.
  const r = await prisma.report.findFirst({ where: { id: reportId, deletedAt: null }, include: detailInclude });
  if (!r) throw notFound("Report not found.");
  const mayView = user.role === "ADMIN" || (user.role === "CITIZEN" ? r.citizenId === user.id : r.tasks.some((t) => t.workerId === user.id));
  if (!mayView) throw forbidden("You do not have access to this report.");
  return shapeForRole(r, user.role, user.id);
}

export function shapeForRole(r: ReportDetail, role: Role, viewerId?: number) {
  const isAdmin = role === "ADMIN";
  return {
    id: r.id,
    referenceNo: r.referenceNo,
    status: r.status as ReportStatus,
    priority: r.priority,
    description: r.description,
    latitude: r.latitude,
    longitude: r.longitude,
    locationSource: r.locationSource,
    locationAccuracy: r.locationAccuracy,
    addressText: r.addressText || null,
    severityReported: r.severityReported,
    reviewNote: r.reviewNote,
    isSample: r.isSample,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    category: r.category ? { id: r.category.id, name: r.category.name } : null,
    ward: r.ward ? { id: r.ward.id, name: r.ward.wardName, code: r.ward.wardCode } : null,
    duplicateOf: r.duplicateOf,
    citizen: isAdmin ? { id: r.citizen.id, name: r.citizen.name, phone: r.citizen.phone, email: r.citizen.email } : null,
    images: r.images
      .filter((i) => role !== "CITIZEN" || i.imageType === "REPORT" || r.status === "COMPLETED")
      .map((i) => ({ id: i.id, url: `/api/v1/files/${i.fileKey}`, imageType: i.imageType, createdAt: i.createdAt.toISOString() })),
    ai: r.predictions[0]
      ? {
          modelName: r.predictions[0].modelName,
          modelVersion: r.predictions[0].modelVersion,
          resultStatus: r.predictions[0].resultStatus,
          predictedCategory: r.predictions[0].predictedCategory,
          confidence: r.predictions[0].confidence,
          quantityBand: r.predictions[0].quantityBand,
          quantityMethod: r.predictions[0].quantityMethod,
          correctedCategory: r.predictions[0].correctedCategory,
          correctedQuantity: r.predictions[0].correctedQuantity,
          errorMessage: isAdmin ? r.predictions[0].errorMessage : null,
          createdAt: r.predictions[0].createdAt.toISOString(),
        }
      : null,
    aiHistoryCount: r.predictions.length,
    tasks: role === "CITIZEN"
      ? []
      : r.tasks
          .filter((t) => isAdmin || t.workerId === viewerId)
          .map((t) => ({
            id: t.id,
            worker: t.worker,
            assignedBy: isAdmin ? t.assigner : null,
            assignedAt: t.assignedAt.toISOString(),
            dueAt: t.dueAt?.toISOString() ?? null,
            taskStatus: t.taskStatus,
            workNotes: t.workNotes,
            completionNote: t.completionNote,
            startedAt: t.startedAt?.toISOString() ?? null,
            completedAt: t.completedAt?.toISOString() ?? null,
            isCurrent: t.isCurrent,
          })),
    timeline: r.statusHistory.map((h) => ({
      id: h.id,
      oldStatus: h.oldStatus,
      newStatus: h.newStatus,
      // Assignment notes name the worker and carry staff instructions.
      note: role === "CITIZEN" && h.newStatus === "ASSIGNED" ? null : h.note,
      changedAt: h.changedAt.toISOString(),
      actor: isAdmin ? { name: h.actor.name, role: h.actor.role } : { name: roleLabel(h.actor.role, role), role: h.actor.role },
    })),
  };
}
export type ShapedReport = ReturnType<typeof shapeForRole>;

/** Staff names stay internal; the citizen sees "You" only on their own report's steps. */
function roleLabel(role: string, viewer: Role) {
  return role === "ADMIN" ? "Corporation staff" : role === "WORKER" ? "Sanitation team" : viewer === "CITIZEN" ? "You" : "Citizen";
}

/**
 * Takes the citizen's completed reports off their own lists. Nothing is deleted: staff, analytics
 * and direct links still have them. Raw SQL so that "last updated" does not change for staff.
 */
export async function clearCompletedReports(citizen: CurrentUser) {
  return prisma.$executeRaw`UPDATE reports SET citizen_cleared_at = ${new Date()}
    WHERE citizen_id = ${citizen.id} AND status = 'COMPLETED' AND citizen_cleared_at IS NULL AND deleted_at IS NULL`;
}

export async function listReports(user: CurrentUser, filters: Filters, page = 1, pageSize = 20) {
  const scope: Prisma.ReportWhereInput =
    user.role === "ADMIN" ? {} : user.role === "CITIZEN" ? { citizenId: user.id, citizenClearedAt: null } : { tasks: { some: { workerId: user.id } } };
  const where = reportWhere(filters, scope);
  const rowsOf = (p: number) => prisma.report.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (p - 1) * pageSize,
    take: pageSize,
    include: {
      category: { select: { name: true } },
      ward: { select: { wardName: true } },
      predictions: { orderBy: { id: "desc" }, take: 1, select: { resultStatus: true, predictedCategory: true, confidence: true } },
      images: { where: { imageType: "REPORT" }, orderBy: { id: "asc" }, take: 1, select: { fileKey: true } },
    },
  });
  const [total, found] = await Promise.all([prisma.report.count({ where }), rowsOf(page)]);
  // Past the end (reports were cleared, or an old link): show the last page rather than an empty one.
  const last = Math.max(1, Math.ceil(total / pageSize));
  const rows = page > last ? await rowsOf(last) : found;
  page = Math.min(page, last);
  return {
    total,
    page,
    pageSize,
    items: rows.map((r) => ({
      id: r.id,
      referenceNo: r.referenceNo,
      status: r.status as ReportStatus,
      priority: r.priority,
      category: r.category?.name ?? null,
      ward: r.ward?.wardName ?? null,
      addressText: r.addressText || null,
      latitude: r.latitude,
      longitude: r.longitude,
      createdAt: r.createdAt.toISOString(),
      isSample: r.isSample,
      thumbUrl: r.images[0] ? `/api/v1/files/${r.images[0].fileKey}` : null,
      ai: r.predictions[0] ?? null,
    })),
  };
}

// ---------------------------------------------------------------------------
// Duplicate detection (FR-23): nearby, recent, not rejected.
// ---------------------------------------------------------------------------
export async function findPossibleDuplicates(reportId: number) {
  const [r, { duplicateRadiusMeters, duplicateWindowDays }] = await Promise.all([prisma.report.findUnique({ where: { id: reportId } }), getSettings()]);
  if (!r) throw notFound("Report not found.");
  const box = boundingBox({ lat: r.latitude, lng: r.longitude }, duplicateRadiusMeters);
  const windowMs = duplicateWindowDays * 86_400_000;
  const candidates = await prisma.report.findMany({
    where: {
      id: { not: r.id },
      deletedAt: null,
      status: { notIn: ["REJECTED", "DUPLICATE"] },
      latitude: { gte: box.minLat, lte: box.maxLat },
      longitude: { gte: box.minLng, lte: box.maxLng },
      createdAt: { gte: new Date(r.createdAt.getTime() - windowMs), lte: new Date(r.createdAt.getTime() + windowMs) },
    },
    include: { category: { select: { name: true } } },
  });
  return candidates
    .map((c) => ({
      id: c.id,
      referenceNo: c.referenceNo,
      status: c.status,
      category: c.category?.name ?? null,
      createdAt: c.createdAt.toISOString(),
      distanceM: Math.round(haversineMeters({ lat: r.latitude, lng: r.longitude }, { lat: c.latitude, lng: c.longitude })),
    }))
    .filter((c) => c.distanceM <= duplicateRadiusMeters)
    .sort((a, b) => a.distanceM - b.distanceM || a.id - b.id)
    .slice(0, 20); // the nearest ones, so cut only after sorting
}

/** A level from the settings, or the one the report already has (it may since have been removed from the settings). */
async function assertPriority(reportId: number, priority: string) {
  if ((await getSettings()).priorities.includes(priority)) return;
  const kept = await prisma.report.findFirst({ where: { id: reportId, priority }, select: { id: true } });
  if (!kept) throw badRequest("Invalid priority.", { priority: "Invalid priority." });
}

// ---------------------------------------------------------------------------
// Admin review (FR-10)
// ---------------------------------------------------------------------------
export async function reviewReport(
  admin: CurrentUser,
  reportId: number,
  input: { decision: "UNDER_REVIEW" | "APPROVED" | "REJECTED" | "DUPLICATE"; note?: string; duplicateOfReference?: string; priority?: string },
) {
  if (input.priority) await assertPriority(reportId, input.priority);
  return prisma.$transaction(async (tx) => {
    const data: Prisma.ReportUncheckedUpdateManyInput = {};
    if (input.note && input.decision !== "UNDER_REVIEW") data.reviewNote = input.note;
    if (input.priority) data.priority = input.priority;
    if (input.decision === "DUPLICATE") {
      const referenceNo = input.duplicateOfReference!.toUpperCase();
      const target = await tx.report.findUnique({ where: { referenceNo }, select: { id: true } });
      if (target) await lockReports(tx, reportId, target.id);
      const original = target && (await tx.report.findUnique({ where: { id: target.id } }));
      if (!original || original.deletedAt || original.id === reportId) throw badRequest("Original report reference not found.", { duplicateOfReference: "Not found." });
      const follower = await tx.report.findFirst({ where: { duplicateOfId: reportId, status: "DUPLICATE", deletedAt: null }, select: { id: true } });
      const problem = duplicateProblem(original.status, !!follower);
      if (problem) throw badRequest(problem, { duplicateOfReference: problem });
      data.duplicateOfId = original.id;
    }
    if (input.decision === "REJECTED") {
      // Its duplicates count on this report being cleaned. Locked, so that none can be added in the meantime.
      await lockReports(tx, reportId);
      const follower = await tx.report.findFirst({ where: { duplicateOfId: reportId, status: "DUPLICATE", deletedAt: null }, select: { referenceNo: true } });
      if (follower) throw badRequest(`${follower.referenceNo} is marked as a duplicate of this report, so nobody would clean it. Put that report back under review first.`);
    }
    if (input.decision === "UNDER_REVIEW") {
      data.duplicateOfId = null;
      data.reviewNote = null;
    }
    const r = await transitionStatus(tx, { reportId, to: input.decision, actor: admin, note: input.note, data });
    await audit(admin.id, "report.review", "report", reportId, { decision: input.decision }, tx);
    return r;
  });
}

// ---------------------------------------------------------------------------
// Assignment / reassignment (FR-11, FR-22, NFR-05)
// ---------------------------------------------------------------------------
export async function assignReport(
  admin: CurrentUser,
  reportId: number,
  input: { workerId: number; priority: string; dueAt?: string; note?: string },
) {
  await assertPriority(reportId, input.priority);
  const dueAt = input.dueAt ? (input.dueAt.length === 10 ? dayEnd(input.dueAt) : new Date(input.dueAt)) : null;
  if (dueAt && Number.isNaN(dueAt.getTime())) throw badRequest("Invalid due date.", { dueAt: "Invalid date." });
  if (dueAt && dueAt.getTime() < Date.now()) throw badRequest("The due date is in the past.", { dueAt: "Choose today or a later date." });

  return prisma.$transaction(async (tx) => {
    await lockReports(tx, reportId);
    // Held until the task is saved, so the account cannot be deactivated in between.
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${input.workerId} FOR SHARE`;
    const worker = await tx.user.findFirst({ where: { id: input.workerId, role: "WORKER", isActive: true } });
    if (!worker) throw badRequest("Choose an active sanitation worker.", { workerId: "Worker is not active." });

    const current = await tx.task.findFirst({ where: { reportId, isCurrent: true } });
    if (current && current.workerId === worker.id && current.taskStatus !== "COMPLETED")
      throw conflict("This report is already assigned to that worker.");

    const reassign = current && current.taskStatus !== "COMPLETED";
    if (current) {
      await tx.task.update({
        where: { id: current.id },
        data: { isCurrent: false, taskStatus: current.taskStatus === "COMPLETED" ? "COMPLETED" : "REASSIGNED" },
      });
      if (reassign && current.workerId !== worker.id)
        await notify(current.workerId, `A task has been reassigned away from you.`, reportId, tx);
    }

    const task = await tx.task.create({
      data: { reportId, workerId: worker.id, assignedBy: admin.id, dueAt, taskStatus: "ASSIGNED" },
    });
    const report = await transitionStatus(tx, {
      reportId,
      to: "ASSIGNED",
      actor: admin,
      note: input.note || (reassign ? `Reassigned to ${worker.name}` : `Assigned to ${worker.name}`),
      data: { priority: input.priority },
    });
    await notify(worker.id, `New cleanup task ${report.referenceNo} (${input.priority} priority) assigned to you.`, reportId, tx);
    await audit(admin.id, reassign ? "task.reassign" : "task.assign", "task", task.id, {
      reportId,
      workerId: worker.id,
      previousWorkerId: current?.workerId ?? null,
    }, tx);
    return task;
  });
}

export async function reopenReport(admin: CurrentUser, reportId: number, note: string) {
  return prisma.$transaction(async (tx) => {
    await lockReports(tx, reportId);
    await tx.task.updateMany({ where: { reportId, isCurrent: true }, data: { isCurrent: false } });
    return transitionStatus(tx, { reportId, to: "REOPENED", actor: admin, note });
  });
}

/** Checks that referenced ward/category rows exist (and, if required, are active) so bad ids give a 400, not a 500. */
export async function assertRefs(
  refs: { wardId?: number | null; categoryId?: number | null },
  opts: { activeOnly?: boolean } = {},
  tx: Tx = prisma,
) {
  const active = opts.activeOnly ? { isActive: true } : {};
  if (refs.wardId != null && !(await tx.ward.findFirst({ where: { id: refs.wardId, ...active } })))
    throw badRequest("Choose a valid ward.", { wardId: "Invalid ward." });
  if (refs.categoryId != null && !(await tx.wasteCategory.findFirst({ where: { id: refs.categoryId, ...active } })))
    throw badRequest("Choose a valid category.", { categoryId: "Invalid category." });
}

/** A cleared text box means "not given", which is stored as null like on a new report. */
function blankAsNull<T extends { addressText?: string; description?: string }>(input: T) {
  return {
    ...input,
    ...(input.addressText === "" ? { addressText: null } : {}),
    ...(input.description === "" ? { description: null } : {}),
  };
}

export async function updateReportFields(
  admin: CurrentUser,
  reportId: number,
  input: { wardId?: number | null; priority?: string; categoryId?: number | null; addressText?: string; description?: string; latitude?: number; longitude?: number },
) {
  if (input.priority) await assertPriority(reportId, input.priority);
  return prisma.$transaction(async (tx) => {
    await lockReports(tx, reportId);
    const before = await tx.report.findFirst({ where: { id: reportId, deletedAt: null } });
    if (!before) throw notFound("Report not found.");
    await assertRefs(input, {}, tx);
    let data: Prisma.ReportUncheckedUpdateInput = blankAsNull(input);
    if (input.latitude !== undefined && input.longitude !== undefined) {
      // The pin was moved by hand: how exact the phone's reading was no longer applies, and it may be in another ward.
      const wardId = input.wardId !== undefined ? input.wardId : await nearestWardId(input.latitude, input.longitude, tx);
      data = { ...data, wardId, locationSource: "MAP_PIN", locationAccuracy: null };
    }
    const updated = await tx.report.update({ where: { id: reportId }, data });
    const changes = Object.fromEntries(
      Object.keys(data).map((k) => [k, { from: (before as Record<string, unknown>)[k], to: (data as Record<string, unknown>)[k] }]),
    );
    await audit(admin.id, "report.update", "report", reportId, changes, tx);
    return updated;
  });
}

/** Citizens may edit description/address only before review starts. */
export async function updateOwnReport(user: CurrentUser, reportId: number, input: { description?: string; addressText?: string; categoryId?: number | null }) {
  await prisma.$transaction(async (tx) => {
    await lockReports(tx, reportId);
    const r = await tx.report.findFirst({ where: { id: reportId, citizenId: user.id, deletedAt: null } });
    if (!r) throw forbidden("You do not have access to this report.");
    if (r.status !== "SUBMITTED") throw conflict("This report is already being processed and can no longer be edited.");
    await assertRefs({ categoryId: input.categoryId }, { activeOnly: true }, tx);
    await tx.report.update({ where: { id: reportId }, data: blankAsNull(input) });
    await audit(user.id, "report.update.citizen", "report", reportId, { fields: Object.keys(input) }, tx);
  });
}

// ---------------------------------------------------------------------------
// AI correction (AI-02, AI-08): keep original prediction, store corrected values.
// ---------------------------------------------------------------------------
export async function correctAi(
  user: CurrentUser,
  reportId: number,
  input: { correctedCategory?: string; correctedQuantity?: string },
) {
  await assertCanViewReport(user, reportId);
  if (user.role === "WORKER") throw forbidden();

  return prisma.$transaction(async (tx) => {
    await lockReports(tx, reportId);
    const report = await tx.report.findUniqueOrThrow({ where: { id: reportId } });
    if (user.role === "CITIZEN" && report.status !== "SUBMITTED")
      throw conflict("The category can only be corrected before the report is reviewed.");
    const pred = await tx.aiPrediction.findFirst({ where: { reportId }, orderBy: { id: "desc" } });
    if (pred) {
      await tx.aiPrediction.update({
        where: { id: pred.id },
        data: {
          ...(input.correctedCategory ? { correctedCategory: input.correctedCategory } : {}),
          ...(input.correctedQuantity ? { correctedQuantity: input.correctedQuantity } : {}),
          correctedById: user.id,
          correctedAt: new Date(),
        },
      });
    }
    const data: Prisma.ReportUpdateInput = {};
    if (input.correctedCategory) {
      const cat = await tx.wasteCategory.findFirst({ where: { name: input.correctedCategory } });
      data.category = cat ? { connect: { id: cat.id } } : { disconnect: true };
    }
    if (input.correctedQuantity) data.severityReported = input.correctedQuantity;
    await tx.report.update({ where: { id: reportId }, data });
    await audit(user.id, "ai.correct", "report", reportId, {
      original: pred ? { category: pred.predictedCategory, quantity: pred.quantityBand } : null,
      corrected: input,
    }, tx);
  });
}

// ---------------------------------------------------------------------------
// Worker task actions (FR-12..FR-14)
// ---------------------------------------------------------------------------
async function loadOwnTask(worker: CurrentUser, taskId: number, tx: Tx = prisma) {
  const task = await tx.task.findUnique({ where: { id: taskId } });
  if (!task || task.workerId !== worker.id) throw forbidden("This task is not assigned to you.");
  if (!task.isCurrent) throw conflict("This task has been reassigned or closed.");
  return task;
}

/** The worker's task, read after locking its report so that nobody can reassign it while it is being saved. */
async function lockOwnTask(worker: CurrentUser, taskId: number, tx: Tx) {
  await lockReports(tx, (await loadOwnTask(worker, taskId, tx)).reportId);
  return loadOwnTask(worker, taskId, tx);
}

export async function startTask(worker: CurrentUser, taskId: number, workNotes?: string) {
  return prisma.$transaction(async (tx) => {
    const task = await lockOwnTask(worker, taskId, tx);
    if (task.taskStatus !== "ASSIGNED") throw conflict("Only a newly assigned task can be started.");
    await tx.task.update({
      where: { id: task.id },
      data: { taskStatus: "IN_PROGRESS", startedAt: new Date(), ...(workNotes ? { workNotes } : {}) },
    });
    await transitionStatus(tx, { reportId: task.reportId, to: "IN_PROGRESS", actor: worker, note: workNotes || "Work started" });
  });
}

export async function addWorkNotes(worker: CurrentUser, taskId: number, workNotes: string) {
  await prisma.$transaction(async (tx) => {
    const task = await lockOwnTask(worker, taskId, tx);
    if (task.taskStatus === "COMPLETED") throw conflict("This task is already completed.");
    const merged = task.workNotes ? `${task.workNotes}\n${workNotes}` : workNotes;
    await tx.task.update({ where: { id: taskId }, data: { workNotes: storable(merged.slice(-4000)) } });
    await audit(worker.id, "task.notes", "task", taskId, undefined, tx);
  });
}

export async function completeTask(worker: CurrentUser, taskId: number, completionNote: string, photo: File | null) {
  completionNote = completionSchema.parse({ completionNote }).completionNote;
  if (!photo) throw badRequest("An after-cleanup photo is required.", { photo: "An after-cleanup photo is required." });
  const pre = await loadOwnTask(worker, taskId);
  if (pre.taskStatus !== "IN_PROGRESS") throw conflict("Start the task before marking it completed.");

  let stored: StoredImage;
  try {
    stored = await storeImage(photo, "After-cleanup photo");
  } catch (e) {
    if (e instanceof AppError && e.status === 400) e.details = { photo: e.message };
    throw e;
  }
  try {
    return await prisma.$transaction(async (tx) => {
      const task = await lockOwnTask(worker, taskId, tx);
      const done = await tx.task.updateMany({
        where: { id: task.id, taskStatus: "IN_PROGRESS" },
        data: { taskStatus: "COMPLETED", completedAt: new Date(), completionNote },
      });
      if (done.count !== 1) throw conflict("This task was already completed.");
      await tx.reportImage.create({
        data: { ...stored, reportId: task.reportId, taskId: task.id, imageType: "COMPLETION", uploadedBy: worker.id },
      });
      await transitionStatus(tx, { reportId: task.reportId, to: "COMPLETED", actor: worker, note: completionNote });
      await audit(worker.id, "task.complete", "task", task.id, { reportId: task.reportId }, tx);
    });
  } catch (e) {
    await deleteImage(stored.fileKey);
    throw e;
  }
}

export async function listWorkerTasks(worker: CurrentUser, status?: string) {
  const tasks = await prisma.task.findMany({
    where: {
      workerId: worker.id,
      OR: [{ isCurrent: true }, { taskStatus: "COMPLETED" }],
      ...(status && status !== "ALL" ? { taskStatus: status } : {}),
    },
    orderBy: [{ dueAt: { sort: "asc", nulls: "last" } }, { assignedAt: "desc" }, { id: "desc" }],
    include: {
      report: {
        include: {
          category: { select: { name: true } },
          ward: { select: { wardName: true } },
          images: { where: { imageType: "REPORT" }, orderBy: { id: "asc" }, take: 1, select: { fileKey: true } },
        },
      },
    },
  });
  return tasks.sort(byTaskStatus).map((t) => ({
    id: t.id,
    taskStatus: t.taskStatus,
    assignedAt: t.assignedAt.toISOString(),
    dueAt: t.dueAt?.toISOString() ?? null,
    completedAt: t.completedAt?.toISOString() ?? null,
    report: {
      id: t.report.id,
      referenceNo: t.report.referenceNo,
      priority: t.report.priority,
      status: t.report.status,
      category: t.report.category?.name ?? "Not sure",
      ward: t.report.ward?.wardName ?? null,
      addressText: t.report.addressText || null,
      latitude: t.report.latitude,
      longitude: t.report.longitude,
      thumbUrl: t.report.images[0] ? `/api/v1/files/${t.report.images[0].fileKey}` : null,
    },
  }));
}

export function assertStatus(v: unknown): ReportStatus {
  if (!isReportStatus(v)) throw badRequest("Invalid status.");
  return v;
}
