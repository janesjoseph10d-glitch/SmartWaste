import "server-only";
import sharp from "sharp";
import { positiveNumber } from "@/lib/config";
import { AI_LABELS, type AiLabel } from "@/lib/constants";

// AI model adapter (SRS §5.1, §5.4). The rest of the app only depends on the
// `Classifier` interface, so a trained TensorFlow/Keras model can be plugged in
// through the "remote" adapter (an HTTP inference service) without code changes.
//
// IMPORTANT: no trained, evaluated waste-image model ships with this project.
// The "baseline" adapter is a transparent colour heuristic, clearly labelled as a
// DEMO baseline. Its predictions must never be presented as validated AI.

export type ClassifierResult = {
  label: AiLabel;
  confidence: number; // 0..1
  scores?: Partial<Record<AiLabel, number>>;
};

export type Classifier = {
  name: string;
  version: string;
  isValidated: boolean;
  classify(image: Buffer): Promise<ClassifierResult>;
};

/** Transparent colour-statistics heuristic. Not a machine-learning model. */
export const baselineClassifier: Classifier = {
  name: "baseline-colour-heuristic",
  version: "0.1.0-demo",
  isValidated: false,
  async classify(image) {
    const { data, info } = await sharp(image).resize(96, 96, { fit: "cover" }).removeAlpha().raw()
      .toBuffer({ resolveWithObject: true });
    let green = 0, brown = 0, grey = 0, vivid = 0;
    const px = info.width * info.height;
    for (let i = 0; i < data.length; i += 3) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;
      if (sat < 0.15 && max > 60) grey++;
      else if (g > r && g > b && sat > 0.2) green++;
      else if (r > b && g > b && r >= g && sat > 0.2 && max < 200) brown++;
      if (sat > 0.55 && max > 120) vivid++;
    }
    const organic = (green + brown * 0.8) / px;
    const debris = grey / px;
    const plastic = vivid / px + (grey / px) * 0.15;
    const raw: Record<AiLabel, number> = {
      Organic: organic,
      "Construction Debris": debris,
      Plastic: plastic,
      Other: 0.15,
    };
    const total = Object.values(raw).reduce((a, b) => a + b, 0) || 1;
    const scores = Object.fromEntries(AI_LABELS.map((l) => [l, raw[l] / total])) as Record<AiLabel, number>;
    const [label, p] = (Object.entries(scores) as [AiLabel, number][]).sort((a, b) => b[1] - a[1])[0];
    // Heuristic confidence is deliberately capped: it is not calibrated.
    return { label, confidence: Math.min(0.7, Number(p.toFixed(3))), scores };
  },
};

/** Calls an external inference service: POST image/jpeg → { label, confidence, model_version?, scores? } */
export function remoteClassifier(url: string, timeoutMs: number): Classifier {
  return {
    name: "remote-model",
    version: "remote",
    isValidated: true,
    async classify(image) {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "content-type": "image/jpeg" },
          body: new Uint8Array(image),
          signal: ctrl.signal,
        });
        if (!res.ok) throw new Error(`Inference service returned HTTP ${res.status}`);
        const json = (await res.json()) as { label?: string; confidence?: number; model_version?: string; scores?: Record<string, number> };
        const label = AI_LABELS.find((l) => l.toLowerCase() === String(json.label ?? "").toLowerCase()) ?? "Other";
        const confidence = Number(json.confidence);
        if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) throw new Error("Invalid confidence from inference service");
        if (json.model_version) this.version = String(json.model_version).slice(0, 50);
        return { label, confidence, scores: json.scores as ClassifierResult["scores"] };
      } finally {
        clearTimeout(t);
      }
    },
  };
}

export type AiMode = "baseline" | "remote" | "disabled";

export function aiMode(): AiMode {
  const m = (process.env.AI_MODE ?? "baseline").toLowerCase();
  return m === "remote" || m === "disabled" ? m : "baseline";
}

export function getClassifier(): Classifier | null {
  const mode = aiMode();
  if (mode === "disabled") return null;
  if (mode === "remote")
    return remoteClassifier(process.env.AI_REMOTE_URL ?? "http://127.0.0.1:5001/predict", positiveNumber(process.env.AI_TIMEOUT_MS, 8000, 120_000));
  return baselineClassifier;
}
