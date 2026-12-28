import { z } from "zod";
import { handle, ok, parseJson } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { clearNotifications, listNotificationsWithLinks, markRead, unreadCount } from "@/lib/services/notification-service";
import { rowId } from "@/lib/validation";

export const GET = handle(async () => {
  const user = await requireUser();
  const [items, unread] = await Promise.all([listNotificationsWithLinks(user, 100), unreadCount(user.id)]);
  return ok({ unread, items });
});

const idsSchema = z.object({ ids: z.array(rowId).max(200).or(z.literal("all")) });

// PATCH { ids: number[] | "all" } — mark the caller's notifications as read
export const PATCH = handle(async (req: Request) => {
  const user = await requireUser();
  const { ids } = await parseJson(req, idsSchema);
  await markRead(user.id, ids);
  return ok({ unread: await unreadCount(user.id) });
});

// DELETE { ids: number[] | "all" } — clear the caller's notifications
export const DELETE = handle(async (req: Request) => {
  const user = await requireUser();
  const { ids } = await parseJson(req, idsSchema);
  await clearNotifications(user.id, ids);
  return ok({ unread: await unreadCount(user.id) });
});
