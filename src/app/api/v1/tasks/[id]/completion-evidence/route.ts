import { handle, ok, parseId } from "@/lib/api";
import { requireUser } from "@/lib/auth/current-user";
import { badRequest } from "@/lib/errors";
import { checkRateLimit } from "@/lib/rate-limit";
import { completeTask } from "@/lib/services/report-service";
import { storable } from "@/lib/validation";

// POST multipart/form-data: photo (after-cleanup image), completionNote (FR-14, AC-05)
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const worker = await requireUser("WORKER");
  checkRateLimit(`complete:${worker.id}`, 30, 60 * 60_000);
  const id = parseId((await ctx.params).id);
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw badRequest("Submit completion evidence as multipart form data.");
  }
  const photo = form.get("photo");
  const note = form.get("completionNote");
  await completeTask(worker, id, typeof note === "string" ? storable(note) : "", photo instanceof File && photo.size > 0 ? photo : null);
  return ok({ id, taskStatus: "COMPLETED" }, 201);
});
