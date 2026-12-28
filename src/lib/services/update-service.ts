import "server-only";
import { prisma } from "@/lib/db";
import type { Role } from "@/lib/constants";

/**
 * A short text that changes when something this user's pages show has changed. Open pages ask for it
 * and reload their data only when it differs, so each check is one query on indexed columns.
 */
export async function changeStamp(user: { id: number; role: Role }): Promise<string> {
  const [row] = await (user.role === "ADMIN"
    // Every change staff can see is in the audit log, except an analysis finishing.
    ? prisma.$queryRaw<{ s: string }[]>`SELECT concat_ws('.',
        (SELECT id FROM audit_logs WHERE action <> 'auth.login' ORDER BY id DESC LIMIT 1),
        (SELECT string_agg(id || result_status, ',') FROM (SELECT id, result_status FROM ai_predictions ORDER BY id DESC LIMIT 20) p),
        (SELECT max(id) FROM notifications WHERE user_id = ${user.id}),
        (SELECT count(*) FROM notifications WHERE user_id = ${user.id} AND read_at IS NULL)) AS s`
    : user.role === "WORKER"
      ? prisma.$queryRaw<{ s: string }[]>`SELECT concat_ws('.',
        (SELECT concat(max(t.id), '-', count(*) FILTER (WHERE t.is_current), '-', max(r.updated_at)) FROM tasks t JOIN reports r ON r.id = t.report_id WHERE t.worker_id = ${user.id}),
        (SELECT max(id) FROM notifications WHERE user_id = ${user.id}),
        (SELECT count(*) FROM notifications WHERE user_id = ${user.id} AND read_at IS NULL)) AS s`
      : prisma.$queryRaw<{ s: string }[]>`SELECT concat_ws('.',
        (SELECT concat(count(*), '-', max(updated_at)) FROM reports WHERE citizen_id = ${user.id} AND deleted_at IS NULL),
        (SELECT concat(max(p.id), '-', count(p.completed_at)) FROM ai_predictions p JOIN reports r ON r.id = p.report_id WHERE r.citizen_id = ${user.id}),
        (SELECT max(id) FROM notifications WHERE user_id = ${user.id}),
        (SELECT count(*) FROM notifications WHERE user_id = ${user.id} AND read_at IS NULL)) AS s`);
  return row.s;
}
