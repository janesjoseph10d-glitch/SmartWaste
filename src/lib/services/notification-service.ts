import { prisma, type Tx } from "@/lib/db";

// In-app notifications (FR-16). External channels (email/web push) can be added by
// reading undelivered rows from this table in a background job.

export async function notify(userId: number, message: string, reportId: number | null = null, tx: Tx = prisma) {
  await tx.notification.create({ data: { userId, reportId, message, channel: "IN_APP" } });
}

export async function listNotifications(userId: number, take = 50) {
  return prisma.notification.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    include: { report: { select: { id: true, referenceNo: true } } },
  });
}

/** Notifications plus the page this user's role opens for each one (null when there is none). */
export async function listNotificationsWithLinks(user: { id: number; role: string }, take = 50) {
  const items = await listNotifications(user.id, take);
  const taskByReport = new Map<number, number>();
  if (user.role === "WORKER") {
    const reportIds = [...new Set(items.map((n) => n.reportId).filter((x): x is number => x != null))];
    const tasks = await prisma.task.findMany({ where: { workerId: user.id, reportId: { in: reportIds } }, orderBy: { id: "desc" }, select: { id: true, reportId: true } });
    for (const t of tasks) if (!taskByReport.has(t.reportId)) taskByReport.set(t.reportId, t.id);
  }
  const hrefFor = (reportId: number | null) => {
    if (reportId == null) return null;
    if (user.role === "ADMIN") return `/admin/reports/${reportId}`;
    if (user.role === "CITIZEN") return `/citizen/reports/${reportId}`;
    const taskId = taskByReport.get(reportId);
    return taskId ? `/worker/tasks/${taskId}` : null;
  };
  return items.map((n) => ({ ...n, href: hrefFor(n.reportId) }));
}

/** What the bell counts: reports with something unread, plus unread messages about no report. */
export async function unreadCount(userId: number) {
  const byReport = await prisma.notification.groupBy({ by: ["reportId"], where: { userId, readAt: null }, _count: true });
  return byReport.reduce((sum, g) => sum + (g.reportId == null ? g._count : 1), 0);
}

export async function markRead(userId: number, ids: number[] | "all") {
  await prisma.notification.updateMany({
    where: { userId, readAt: null, ...(ids === "all" ? {} : { id: { in: ids } }) },
    data: { readAt: new Date() },
  });
}

/** Deletes the user's own notifications. The report's status history is kept separately. */
export async function clearNotifications(userId: number, ids: number[] | "all") {
  await prisma.notification.deleteMany({ where: { userId, ...(ids === "all" ? {} : { id: { in: ids } }) } });
}
