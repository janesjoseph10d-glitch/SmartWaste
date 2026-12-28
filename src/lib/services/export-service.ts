import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { prisma } from "@/lib/db";
import type { Filters } from "@/lib/validation";
import { wardSummary } from "./analytics-service";
import { reportWhere } from "./filters";

// Ward-wise exports (FR-20, AC-08). Exports never include citizen names, emails or phones.

function csvCell(v: unknown): string {
  let s = v == null ? "" : String(v);
  // Neutralise spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
const csvLine = (cells: unknown[]) => cells.map(csvCell).join(",");

function describeFilters(f: Filters, wardName?: string, catName?: string) {
  return [
    `Date: ${f.from ?? "start"} to ${f.to ?? "today"}`,
    `Ward: ${wardName ?? "All"}`,
    `Category: ${catName ?? "All"}`,
    `Status: ${f.status ?? "All"}`,
    `Priority: ${f.priority ?? "All"}`,
  ].join(" | ");
}

async function filterNames(f: Filters) {
  const [ward, cat] = await Promise.all([
    f.wardId ? prisma.ward.findUnique({ where: { id: f.wardId } }) : null,
    f.categoryId ? prisma.wasteCategory.findUnique({ where: { id: f.categoryId } }) : null,
  ]);
  return { wardName: ward?.wardName, catName: f.categoryId === 0 ? "Not sure" : cat?.name };
}

export async function wardReportCsv(f: Filters): Promise<string> {
  const { categories, rows } = await wardSummary(f);
  const { wardName, catName } = await filterNames(f);
  const lines = [
    csvLine(["Smart Waste Watch - Ward-wise summary"]),
    csvLine([describeFilters(f, wardName, catName)]),
    csvLine([`Generated ${new Date().toISOString()}`]),
    "",
    csvLine(["Ward code", "Ward", "Total", "Pending review", "Active", "Completed", "Rejected/Duplicate", ...categories]),
    ...rows.map((r) =>
      csvLine([r.wardCode, r.wardName, r.total, r.pending, r.active, r.completed, r.rejected, ...categories.map((c) => r.byCategory[c] ?? 0)]),
    ),
  ];
  return lines.join("\r\n");
}

/** Report-level CSV without personal data. Coordinates are included because this export is admin-only. */
export async function reportsCsv(f: Filters): Promise<string> {
  const reports = await prisma.report.findMany({
    where: reportWhere(f),
    orderBy: { createdAt: "asc" },
    include: { category: true, ward: true, tasks: { where: { isCurrent: true }, select: { completedAt: true } } },
    take: 10_000,
  });
  const lines = [
    csvLine(["Reference", "Created", "Ward", "Category", "Status", "Priority", "Severity (visual estimate)", "Latitude", "Longitude", "Completed at", "Sample data"]),
    ...reports.map((r) =>
      csvLine([
        r.referenceNo,
        r.createdAt.toISOString(),
        r.ward?.wardName ?? "",
        r.category?.name ?? "Not sure",
        r.status,
        r.priority,
        r.severityReported ?? "",
        r.latitude.toFixed(5),
        r.longitude.toFixed(5),
        r.tasks[0]?.completedAt?.toISOString() ?? "",
        r.isSample ? "yes" : "no",
      ]),
    ),
  ];
  return lines.join("\r\n");
}

/** Standard PDF fonts only cover WinAnsi; replace other characters so drawing never throws. */
const pdfSafe = (v: unknown) => String(v).replace(/[\u2013\u2014]/g, "-").replace(/[^\x20-\x7E]/g, "?");

export async function wardReportPdf(f: Filters): Promise<Uint8Array> {
  const { rows } = await wardSummary(f);
  const { wardName, catName } = await filterNames(f);
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const navy = rgb(0.08, 0.2, 0.3);

  const cols = [
    { h: "Code", w: 50 }, { h: "Ward", w: 190 }, { h: "Total", w: 50 }, { h: "Pending", w: 60 },
    { h: "Active", w: 55 }, { h: "Completed", w: 70 }, { h: "Rej./Dup.", w: 60 },
  ];
  let page = pdf.addPage([595, 842]);
  let y = 800;
  const header = () => {
    page.drawText("Smart Waste Watch - Ward-wise Summary", { x: 40, y, size: 16, font: bold, color: navy });
    y -= 18;
    page.drawText(pdfSafe(describeFilters(f, wardName, catName)), { x: 40, y, size: 8, font, color: rgb(0.3, 0.3, 0.3) });
    y -= 12;
    page.drawText(`Generated ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}`, { x: 40, y, size: 8, font, color: rgb(0.3, 0.3, 0.3) });
    y -= 22;
    let x = 40;
    page.drawRectangle({ x: 36, y: y - 4, width: 540, height: 16, color: navy });
    for (const c of cols) {
      page.drawText(c.h, { x, y, size: 9, font: bold, color: rgb(1, 1, 1) });
      x += c.w;
    }
    y -= 18;
  };
  header();
  const totals = { total: 0, pending: 0, active: 0, completed: 0, rejected: 0 };
  for (const r of rows) {
    if (y < 60) {
      page = pdf.addPage([595, 842]);
      y = 800;
      header();
    }
    const cells = [r.wardCode, r.wardName.slice(0, 38), r.total, r.pending, r.active, r.completed, r.rejected];
    let x = 40;
    cells.forEach((v, i) => {
      page.drawText(pdfSafe(v), { x, y, size: 9, font });
      x += cols[i].w;
    });
    y -= 15;
    totals.total += r.total; totals.pending += r.pending; totals.active += r.active;
    totals.completed += r.completed; totals.rejected += r.rejected;
  }
  y -= 4;
  let x = 40;
  ["", "All wards", totals.total, totals.pending, totals.active, totals.completed, totals.rejected].forEach((v, i) => {
    page.drawText(String(v), { x, y, size: 9, font: bold });
    x += cols[i].w;
  });
  y -= 30;
  page.drawText("Contains aggregated counts only; no citizen personal data. Sample/demo reports are included if present.", {
    x: 40, y: Math.max(y, 30), size: 7, font, color: rgb(0.4, 0.4, 0.4),
  });
  return pdf.save();
}
