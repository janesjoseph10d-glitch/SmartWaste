import { handle, ok } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";

export const GET = handle(async () => ok(await requireUser()));
