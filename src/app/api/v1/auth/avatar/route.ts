import { handle, ok } from "@/lib/api";
import { audit } from "@/lib/audit";
import { avatarUrl, requireUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/db";
import { badRequest } from "@/lib/errors";
import { checkRateLimit } from "@/lib/rate-limit";
import { deleteImage, storeImage } from "@/lib/storage";

/** Points the user at a new picture (or none) and deletes the old file. */
async function replaceAvatar(userId: number, next: string | null) {
  const before = await prisma.user.findUnique({ where: { id: userId }, select: { avatarKey: true } });
  await prisma.user.update({ where: { id: userId }, data: { avatarKey: next } });
  if (before?.avatarKey) await deleteImage(before.avatarKey);
}

// POST /api/v1/auth/avatar — multipart/form-data: photo. Sets the caller's own profile picture.
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  await checkRateLimit(`avatar:${user.id}`, 20, 60 * 60_000);
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw badRequest("Send the photo as multipart form data.");
  }
  const { fileKey } = await storeImage(form.get("photo") as File, "Profile photo", { square: 512 });
  try {
    await replaceAvatar(user.id, fileKey);
  } catch (e) {
    await deleteImage(fileKey);
    throw e;
  }
  await audit(user.id, "user.avatar.update", "user", user.id);
  return ok({ avatarUrl: avatarUrl(fileKey) });
});

// DELETE /api/v1/auth/avatar — back to initials
export const DELETE = handle(async () => {
  const user = await requireUser();
  await replaceAvatar(user.id, null);
  await audit(user.id, "user.avatar.remove", "user", user.id);
  return ok({ avatarUrl: null });
});
