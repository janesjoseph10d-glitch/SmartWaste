import "server-only";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { readImage } from "@/lib/storage";
import { getClassifier } from "./classifier";

// Runs AI analysis for a report (SRS §5.1–5.2, §10.1 step 4–5).
// Called in the background after the report is saved, so AI failure never blocks
// submission (AI-03). Each run creates a new ai_predictions row; history is kept.

export async function analyseReport(reportId: number): Promise<void> {
  const classifier = getClassifier();
  const quantityMethod = (process.env.QUANTITY_ESTIMATOR ?? "none").toLowerCase();

  if (!classifier) {
    await prisma.aiPrediction.create({
      data: {
        reportId,
        modelName: "none",
        modelVersion: "-",
        resultStatus: "DISABLED",
        quantityMethod: "not configured",
        completedAt: new Date(),
      },
    });
    return;
  }

  const pending = await prisma.aiPrediction.create({
    data: {
      reportId,
      modelName: classifier.name,
      modelVersion: classifier.version,
      resultStatus: "PENDING",
      quantityMethod: quantityMethod === "none" ? "not configured" : quantityMethod,
    },
  });

  try {
    const image = await prisma.reportImage.findFirst({
      where: { reportId, imageType: "REPORT" },
      orderBy: { id: "asc" },
    });
    if (!image) throw new Error("Report has no evidence image");
    const buf = await readImage(image.fileKey);
    if (!buf) throw new Error("The photo is missing from storage");
    const { aiConfidenceThreshold } = await getSettings();
    const result = await classifier.classify(buf);

    // AI-06: quantity estimation is only returned when a configured & evaluated estimator exists.
    // No such estimator ships with this project, so the band stays empty and the citizen's
    // own "visual estimate" is shown instead.
    await prisma.aiPrediction.update({
      where: { id: pending.id },
      data: {
        modelVersion: classifier.version,
        predictedCategory: result.label,
        confidence: result.confidence,
        resultStatus: result.confidence >= aiConfidenceThreshold && result.label !== "Other" ? "COMPLETED" : "NEEDS_REVIEW",
        completedAt: new Date(),
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown inference error";
    console.warn(`[ai] analysis failed for report ${reportId}: ${msg}`);
    await prisma.aiPrediction.update({
      where: { id: pending.id },
      data: { resultStatus: "FAILED", errorMessage: msg.slice(0, 500), completedAt: new Date() },
    });
  }
}
