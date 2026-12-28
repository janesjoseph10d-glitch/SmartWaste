import { handle, ok, parseJson } from "@/lib/api";
import { aiMode, getClassifier } from "@/lib/ai/classifier";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth/current-user";
import { getSettings, saveSettings, settingsSchema } from "@/lib/settings";

export const GET = handle(async () => {
  await requireUser("ADMIN");
  const c = getClassifier();
  return ok({
    settings: await getSettings(),
    ai: { mode: aiMode(), model: c ? { name: c.name, version: c.version, validated: c.isValidated } : null },
  });
});

export const PUT = handle(async (req: Request) => {
  const admin = await requireUser("ADMIN");
  const input = await parseJson(req, settingsSchema.partial());
  const before = await getSettings();
  const saved = await saveSettings(input);
  await audit(admin.id, "settings.update", "settings", null, { before, after: saved });
  return ok(saved);
});
