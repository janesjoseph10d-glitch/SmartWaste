import { z } from "zod";
import { prisma } from "@/lib/db";
import { DEFAULT_PRIORITIES } from "@/lib/constants";

const between = (min: number, max: number) => {
  const message = `Enter a number from ${min} to ${max}.`;
  return z.number({ message }).min(min, message).max(max, message);
};
const percent = "Enter a percentage from 0 to 100.";

// Admin-configurable runtime settings, stored in app_settings.
export const settingsSchema = z.object({
  /** AI-04: below this confidence the prediction is "Needs manual review". 0..1 */
  aiConfidenceThreshold: z.number({ message: percent }).min(0, percent).max(1, percent),
  /** AI-10: DBSCAN neighbourhood radius in metres (haversine distance). */
  dbscanEpsMeters: between(10, 5000),
  /** AI-10: DBSCAN minimum number of reports (including the point itself) to form a dense region. */
  dbscanMinSamples: between(2, 50).int("Enter a whole number."),
  /** FR-23: reports within this distance (metres) ... */
  duplicateRadiusMeters: between(5, 1000),
  /** ... and this many days of each other are flagged as possible duplicates. */
  duplicateWindowDays: between(1, 90).int("Enter a whole number."),
  /** FR-21: configurable priority levels, lowest to highest. */
  priorities: z.array(z.string().trim().min(2).max(20).regex(/^[A-Z_]+$/, "Use CAPITAL letters/underscores")).min(2).max(8)
    .refine((v) => new Set(v).size === v.length, "Use each level only once."),
});
export type Settings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  aiConfidenceThreshold: 0.55,
  dbscanEpsMeters: 250,
  dbscanMinSamples: 3,
  duplicateRadiusMeters: 75,
  duplicateWindowDays: 7,
  priorities: DEFAULT_PRIORITIES,
};

/** Settings from their stored rows. A damaged or impossible value falls back to its default; the others are kept. */
export function readSettings(rows: { key: string; value: string }[]): Settings {
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const { key, value } of rows) {
    if (!Object.hasOwn(settingsSchema.shape, key)) continue;
    try {
      const parsed = settingsSchema.shape[key as keyof Settings].safeParse(JSON.parse(value));
      if (parsed.success) out[key] = parsed.data;
    } catch {
      /* not JSON: the default applies */
    }
  }
  return out as Settings;
}

export async function getSettings(): Promise<Settings> {
  return readSettings(await prisma.appSetting.findMany());
}

export async function saveSettings(values: Partial<Settings>) {
  const current = await getSettings();
  const next = settingsSchema.parse({ ...current, ...values });
  await prisma.$transaction(
    Object.entries(next).map(([key, value]) =>
      prisma.appSetting.upsert({
        where: { key },
        create: { key, value: JSON.stringify(value) },
        update: { value: JSON.stringify(value) },
      }),
    ),
  );
  return next;
}
