import { CreditReport } from "../types/credit.types";
import { deriveScoreBreakdown, getScoreCategory } from "../utils/scoreUtils";
import { ParsedPdfResult, parseCreditReportPdf } from "./pdfReportParser";

export type ParsedUploadOutput =
  | { kind: "pdf"; pdfResult: ParsedPdfResult }
  | { kind: "json"; raw: unknown; report: CreditReport | null };

export async function parseUploadedCreditFile(file: File, password?: string): Promise<ParsedUploadOutput> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith(".json") || file.type === "application/json") {
    const text = await file.text();
    try {
      const raw = JSON.parse(text) as unknown;
      return {
        kind: "json",
        raw,
        report: extractCreditReportFromJson(raw),
      };
    } catch {
      throw new Error("The selected JSON file could not be parsed. Check that it contains valid JSON.");
    }
  }

  if (lowerName.endsWith(".pdf") || file.type === "application/pdf") {
    const pdfResult = await parseCreditReportPdf(file, password);
    return { kind: "pdf", pdfResult };
  }

  throw new Error("Please upload an official credit report PDF (.pdf) or an exported JSON file (.json).");
}

// Map an uploaded JSON report into the app's CreditReport model.
export function extractCreditReportFromJson(payload: unknown): CreditReport | null {
  if (!payload || typeof payload !== "object") return null;
  const data = payload as Record<string, unknown>;

  if (typeof data.score === "number" && data.riskFactors && typeof data.riskFactors === "object") {
    const score = Math.max(300, Math.min(900, Math.round(data.score)));
    const rf = data.riskFactors as CreditReport["riskFactors"];
    const base: CreditReport = {
      requestId: typeof data.requestId === "string" ? data.requestId : `UP-${Date.now().toString().slice(-6)}`,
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
