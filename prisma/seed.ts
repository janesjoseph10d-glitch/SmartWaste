/**
 * Development seed — creates roles' demo accounts, waste categories, SAMPLE wards and
 * clearly-labelled SAMPLE reports around Kochi. Nothing here is real municipal data.
 *
 * Run: npm run db:seed   (wipes existing data first — development only)
 */
import "./assert-local";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import sharp from "sharp";
import { analyseReport } from "../src/lib/ai/analysis";
import { rm } from "node:fs/promises";
import { storageRoot, storeImage } from "../src/lib/storage";

// Demo photos stay on this computer, never in the online bucket. Blank, not deleted: Prisma reads .env again.
process.env.SUPABASE_URL = "";

const prisma = new PrismaClient();

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to seed in production.");
  process.exit(1);
}

const CATEGORIES = [
  { name: "Plastic", description: "Plastic bags, bottles, packaging, wrappers" },
  { name: "Organic", description: "Food waste, garden waste, leaves" },
  { name: "Construction Debris", description: "Rubble, concrete, bricks, tiles, sand" },
  { name: "Other", description: "Mixed or other waste types" },
];

// SAMPLE wards with approximate centre points. Replace with the corporation's official
// ward list / boundaries when available (SRS §13.1).
const WARDS = [
  { wardCode: "S-01", wardName: "Fort Kochi (sample)", centerLat: 9.9658, centerLng: 76.2421 },
  { wardCode: "S-02", wardName: "Mattancherry (sample)", centerLat: 9.958, centerLng: 76.259 },
  { wardCode: "S-03", wardName: "Ernakulam South (sample)", centerLat: 9.969, centerLng: 76.29 },
  { wardCode: "S-04", wardName: "Ernakulam North (sample)", centerLat: 9.993, centerLng: 76.287 },
  { wardCode: "S-05", wardName: "Kadavanthra (sample)", centerLat: 9.966, centerLng: 76.299 },
  { wardCode: "S-06", wardName: "Kaloor (sample)", centerLat: 9.998, centerLng: 76.292 },
  { wardCode: "S-07", wardName: "Palarivattom (sample)", centerLat: 10.005, centerLng: 76.307 },
  { wardCode: "S-08", wardName: "Edappally (sample)", centerLat: 10.026, centerLng: 76.308 },
  { wardCode: "S-09", wardName: "Vyttila (sample)", centerLat: 9.968, centerLng: 76.322 },
  { wardCode: "S-10", wardName: "Thevara (sample)", centerLat: 9.94, centerLng: 76.295 },
];

// Dense sample spots so DBSCAN has something to find, plus scattered points (noise).
const SPOTS = [
  { lat: 9.9935, lng: 76.2885, n: 7, cat: "Plastic", addr: "Near Ernakulam North bus stop (sample)" },
  { lat: 10.0255, lng: 76.3085, n: 6, cat: "Organic", addr: "Behind Edappally market (sample)" },
  { lat: 9.9675, lng: 76.3215, n: 5, cat: "Construction Debris", addr: "Vyttila service road (sample)" },
  { lat: 9.9585, lng: 76.2595, n: 4, cat: "Plastic", addr: "Mattancherry canal side (sample)" },
];

let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const jitter = (m: number) => (rand() - 0.5) * 2 * (m / 111_320);

async function sampleImage(cat: string): Promise<File> {
  const palettes: Record<string, string[]> = {
    Plastic: ["#e63946", "#1d78c1", "#f4d35e", "#ffffff", "#2a9d8f"],
    Organic: ["#4f772d", "#6b4f2a", "#90a955", "#8d6e46", "#31572c"],
    "Construction Debris": ["#9a9a9a", "#bdbdbd", "#7a7a7a", "#c9c2b8", "#8c8c8c"],
    Other: ["#7b6d8d", "#a69888", "#5f6f52", "#b08968", "#6c757d"],
  };
  const colors = palettes[cat] ?? palettes.Other;
  const blobs = Array.from({ length: 40 }, () => {
    const c = colors[Math.floor(rand() * colors.length)];
    return `<ellipse cx="${Math.floor(rand() * 640)}" cy="${Math.floor(rand() * 480)}" rx="${20 + Math.floor(rand() * 70)}" ry="${15 + Math.floor(rand() * 50)}" fill="${c}" opacity="0.9"/>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480">
    <rect width="640" height="480" fill="${colors[0]}"/>${blobs}
    <rect x="0" y="420" width="640" height="60" fill="#000" opacity="0.55"/>
    <text x="20" y="460" font-family="Arial, sans-serif" font-size="28" fill="#fff">SAMPLE DATA - ${cat}</text></svg>`;
  const buf = await sharp(Buffer.from(svg)).jpeg({ quality: 80 }).toBuffer();
  return new File([new Uint8Array(buf)], "sample.jpg", { type: "image/jpeg" });
}

const REF = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function ref(d: Date) {
  let s = "";
  for (let i = 0; i < 6; i++) s += REF[Math.floor(rand() * REF.length)];
  return `SWW-${d.toISOString().slice(2, 10).replace(/-/g, "")}-${s}`;
}

async function main() {
  console.log("Clearing existing data and uploads…");
  await rm(storageRoot(), { recursive: true, force: true });
  await prisma.$transaction([
    prisma.hotspotCluster.deleteMany(),
    prisma.hotspotRun.deleteMany(),
    prisma.notification.deleteMany(),
    prisma.statusHistory.deleteMany(),
    prisma.reportImage.deleteMany(),
    prisma.task.deleteMany(),
    prisma.aiPrediction.deleteMany(),
    prisma.report.updateMany({ data: { duplicateOfId: null } }),
    prisma.report.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.passwordReset.deleteMany(),
    prisma.user.deleteMany(),
    prisma.ward.deleteMany(),
    prisma.wasteCategory.deleteMany(),
    prisma.appSetting.deleteMany(),
  ]);

  const cats = Object.fromEntries(
    await Promise.all(CATEGORIES.map(async (c) => [c.name, await prisma.wasteCategory.create({ data: c })] as const)),
  );
  const wards = await Promise.all(WARDS.map((w) => prisma.ward.create({ data: w })));
  const nearestWard = (lat: number, lng: number) =>
    wards.reduce((best, w) => {
      const d = (w.centerLat! - lat) ** 2 + (w.centerLng! - lng) ** 2;
      return d < best.d ? { id: w.id, d } : best;
    }, { id: wards[0].id, d: Infinity }).id;

  const pw = (p: string) => bcrypt.hashSync(p, 12);
  const admin = await prisma.user.create({ data: { name: "Corporation Admin (demo)", email: "admin@sww.local", passwordHash: pw("Admin@1234"), role: "ADMIN" } });
  const w1 = await prisma.user.create({ data: { name: "Anil Kumar (demo worker)", email: "worker1@sww.local", phone: "9800000001", passwordHash: pw("Worker@1234"), role: "WORKER", wardId: wards[3].id } });
  const w2 = await prisma.user.create({ data: { name: "Bindu Thomas (demo worker)", email: "worker2@sww.local", phone: "9800000002", passwordHash: pw("Worker@1234"), role: "WORKER", wardId: wards[7].id } });
  const c1 = await prisma.user.create({ data: { name: "Demo Citizen One", email: "citizen1@sww.local", phone: "9800000011", passwordHash: pw("Citizen@1234"), role: "CITIZEN" } });
  const c2 = await prisma.user.create({ data: { name: "Demo Citizen Two", email: "citizen2@sww.local", phone: "9800000012", passwordHash: pw("Citizen@1234"), role: "CITIZEN" } });
  const citizens = [c1, c2];
  const workers = [w1, w2];

  type Plan = { lat: number; lng: number; cat: string; addr: string };
  const plans: Plan[] = [];
  for (const s of SPOTS) for (let i = 0; i < s.n; i++) plans.push({ lat: s.lat + jitter(90), lng: s.lng + jitter(90), cat: s.cat, addr: s.addr });
  for (let i = 0; i < 8; i++) {
    const w = wards[Math.floor(rand() * wards.length)];
    plans.push({ lat: w.centerLat! + jitter(900), lng: w.centerLng! + jitter(900), cat: CATEGORIES[Math.floor(rand() * 4)].name, addr: `${w.wardName.replace(" (sample)", "")} roadside (sample)` });
  }

  const flow = ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "ASSIGNED", "IN_PROGRESS", "COMPLETED"] as const;
  const severities = ["SMALL", "MEDIUM", "LARGE"];
  console.log(`Creating ${plans.length} sample reports…`);

  for (const [i, p] of plans.entries()) {
    const created = new Date(Date.now() - Math.floor(rand() * 28 * 86_400_000) - 3_600_000);
    const citizen = citizens[i % 2];
    const roll = rand();
    const target =
      roll < 0.08 ? "REJECTED" : roll < 0.14 ? "DUPLICATE" : flow[Math.min(flow.length - 1, Math.floor(rand() * (flow.length + 1)))];
    const img = await storeImage(await sampleImage(p.cat));
    const report = await prisma.report.create({
      data: {
        referenceNo: ref(created),
        citizenId: citizen.id,
        categoryId: rand() < 0.15 ? null : cats[p.cat].id,
        description: `[SAMPLE DATA] ${p.cat} waste reported for demonstration.`,
        latitude: p.lat,
        longitude: p.lng,
        locationSource: rand() < 0.7 ? "GPS" : "MAP_PIN",
        addressText: p.addr,
        wardId: nearestWard(p.lat, p.lng),
        severityReported: severities[Math.floor(rand() * 3)],
        priority: ["LOW", "NORMAL", "NORMAL", "HIGH"][Math.floor(rand() * 4)],
        status: "SUBMITTED",
        isSample: true,
        createdAt: created,
        images: { create: { ...img, imageType: "REPORT", uploadedBy: citizen.id, createdAt: created } },
      },
    });

    // Replay a realistic status history up to the target status.
    let t = created.getTime();
    const step = () => new Date((t = Math.min(Date.now(), t + 2 * 3_600_000 + Math.floor(rand() * 20 * 3_600_000)))); // never in the future
    const hist = async (oldStatus: string | null, newStatus: string, by: number, note: string | null, at: Date) =>
      prisma.statusHistory.create({ data: { reportId: report.id, oldStatus, newStatus, changedBy: by, note, changedAt: at } });
    await hist(null, "SUBMITTED", citizen.id, "Report submitted", created);
    let status = "SUBMITTED";
    const move = async (to: string, by: number, note: string | null = null) => {
      const at = step();
      await hist(status, to, by, note, at);
      status = to;
      return at;
    };

    if (target === "REJECTED") await move("REJECTED", admin.id, "Photo does not show public waste (sample).");
    else if (target === "DUPLICATE") await move("DUPLICATE", admin.id, "Same location already reported (sample).");
    else {
      const idx = flow.indexOf(target);
      if (idx >= 1) await move("UNDER_REVIEW", admin.id);
      if (idx >= 2) await move("APPROVED", admin.id);
      if (idx >= 3) {
        const worker = workers[i % 2];
        const at = await move("ASSIGNED", admin.id, `Assigned to ${worker.name}`);
        const task = await prisma.task.create({
          data: { reportId: report.id, workerId: worker.id, assignedBy: admin.id, assignedAt: at, dueAt: new Date(at.getTime() + 2 * 86_400_000), taskStatus: "ASSIGNED" },
        });
        if (idx >= 4) {
          const s = await move("IN_PROGRESS", worker.id, "Work started");
          await prisma.task.update({ where: { id: task.id }, data: { taskStatus: "IN_PROGRESS", startedAt: s } });
        }
        if (idx >= 5) {
          const done = await move("COMPLETED", worker.id, "Area cleared (sample).");
          const after = await storeImage(await sampleImage("Other"));
          await prisma.reportImage.create({ data: { ...after, reportId: report.id, taskId: task.id, imageType: "COMPLETION", uploadedBy: worker.id, createdAt: done } });
          await prisma.task.update({ where: { id: task.id }, data: { taskStatus: "COMPLETED", completedAt: done, completionNote: "Area cleared (sample)." } });
        }
      }
    }
    await prisma.report.update({ where: { id: report.id }, data: { status, updatedAt: new Date(t) } });
    await analyseReport(report.id);
  }

  await prisma.auditLog.create({ data: { actorId: admin.id, action: "seed.run", entityType: "system", metadataJson: JSON.stringify({ reports: plans.length }) } });

  console.log("\nSeed complete. Demo accounts (development only):");
  console.log("  Admin   admin@sww.local     / Admin@1234");
  console.log("  Worker  worker1@sww.local   / Worker@1234");
  console.log("  Worker  worker2@sww.local   / Worker@1234");
  console.log("  Citizen citizen1@sww.local  / Citizen@1234");
  console.log("  Citizen citizen2@sww.local  / Citizen@1234");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
