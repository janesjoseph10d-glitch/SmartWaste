import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { changeStamp } from "@/lib/services/update-service";

// GET /api/v1/updates — changes when the caller's pages have something new to show (see LiveRefresh)
export const GET = handle(async () => ok({ stamp: await changeStamp(await requireUser()) }));
