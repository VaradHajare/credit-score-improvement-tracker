import { CreditReport } from "../types/credit.types";
import { deriveScoreBreakdown, getScoreCategory } from "../utils/scoreUtils";

const OCR_PARSE_URL =
  import.meta.env.VITE_OCR_PARSE_URL ?? "https://cibil-ocr-api-production.up.railway.app/parse";

export async function parseCreditReportDocument(file: File): Promise<unknown> {
  if (file.name.toLowerCase().endsWith(".json") || file.type === "application/json") {
    const text = await file.text();
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new Error("The selected JSON file could not be parsed. Please check its formatting.");
    }
  }

  const formData = new FormData();
  formData.append("file", file);

  let response: Response;
  try {
    response = await fetch(OCR_PARSE_URL, {
      method: "POST",
      body: formData,
    });
  } catch {
    throw new Error(
      "Unable to reach the document OCR service right now. You can upload an exported JSON report instead."
    );
  }

  if (!response.ok) {
    if (response.status === 404 || response.status >= 500) {
      throw new Error(
        `The remote OCR service is currently unavailable (HTTP ${response.status}). You can still import a JSON credit report directly.`
      );
    }
    throw new Error(`Upload failed (HTTP ${response.status}).`);
  }

  return response.json();
}

// Attempt to map arbitrary parsed report JSON into the app's CreditReport shape.
export function extractCreditReportFromJson(payload: unknown): CreditReport | null {
  if (!payload || typeof payload !== "object") return null;
  const data = payload as Record<string, unknown>;

  if (typeof data.score === "number" && data.riskFactors && typeof data.riskFactors === "object") {
    const score = Math.max(300, Math.min(900, Math.round(data.score)));
    const rf = data.riskFactors as CreditReport["riskFactors"];
    const base: CreditReport = {
      requestId: typeof data.requestId === "string" ? data.requestId : `UP-${Date.now()}`,
      pan: typeof data.pan === "string" ? data.pan.toUpperCase() : "UPLOADED01",
      bureau: typeof data.bureau === "string" ? data.bureau : "CIBIL",
      score,
      riskBand: typeof data.riskBand === "string" ? data.riskBand : getScoreCategory(score),
      scoreRange:
        data.scoreRange && typeof data.scoreRange === "object"
          ? (data.scoreRange as CreditReport["scoreRange"])
          : { min: 300, max: 900 },
      scoreBreakdown: data.scoreBreakdown as CreditReport["scoreBreakdown"],
      riskFactors: {
        paymentBehaviour: {
          latePaymentsLast3Months: rf.paymentBehaviour?.latePaymentsLast3Months ?? 0,
          latePaymentsLast6Months: rf.paymentBehaviour?.latePaymentsLast6Months ?? 0,
          maxDaysPastDue: rf.paymentBehaviour?.maxDaysPastDue ?? 0,
        },
        creditExposure: {
          creditUtilizationPercent: rf.creditExposure?.creditUtilizationPercent ?? 0,
          totalOutstandingDebt: rf.creditExposure?.totalOutstandingDebt ?? 0,
        },
        creditActivity: {
          hardInquiriesLast6Months: rf.creditActivity?.hardInquiriesLast6Months ?? 0,
        },
        creditHistory: {
          creditHistoryLengthYears: rf.creditHistory?.creditHistoryLengthYears ?? 1,
        },
      },
      monthlySnapshots: Array.isArray(data.monthlySnapshots)
        ? (data.monthlySnapshots as CreditReport["monthlySnapshots"])
        : undefined,
      reportGeneratedAt:
        typeof data.reportGeneratedAt === "string" ? data.reportGeneratedAt : new Date().toISOString(),
    };

    return {
      ...base,
      scoreBreakdown: deriveScoreBreakdown(base),
    };
  }

  return null;
}
