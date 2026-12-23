import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { CreditReport } from "../types/credit.types";
import { deriveScoreBreakdown, getScoreCategory } from "../utils/scoreUtils";

export class PdfPasswordError extends Error {
  reason: "required" | "incorrect";

  constructor(reason: "required" | "incorrect") {
    super(
      reason === "required"
        ? "This PDF is password-protected. Enter the PDF password to unlock and parse it."
        : "Incorrect PDF password. Check the password format (often your DOB or PAN) and try again."
    );
    this.name = "PdfPasswordError";
    this.reason = reason;
  }
}

export interface PdfExtractionConfidence {
  score: boolean;
  pan: boolean;
  bureau: boolean;
  utilization: boolean;
  outstandingDebt: boolean;
  latePayments: boolean;
  inquiries: boolean;
  creditAge: boolean;
}

export interface ParsedPdfResult {
  report: CreditReport;
  detected: PdfExtractionConfidence;
  pageCount: number;
  textPreview: string;
}

interface TextChunk {
  str: string;
  x: number;
  y: number;
}

function parseIndianNumber(raw: string): number | null {
  const cleaned = raw.replace(/[^0-9.]/g, "");
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? Math.round(parsed) : null;
}

function parseDateCandidate(raw: string): Date | null {
  const trimmed = raw.trim();

  // DD-MM-YYYY or DD/MM/YYYY
  const dmy = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]) - 1;
    const year = Number(dmy[3]);
    const date = new Date(year, month, day);
    if (!Number.isNaN(date.getTime()) && year >= 1980 && year <= new Date().getFullYear() + 1) {
      return date;
    }
  }

  // YYYY-MM-DD
  const ymd = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (ymd) {
    const year = Number(ymd[1]);
    const month = Number(ymd[2]) - 1;
    const day = Number(ymd[3]);
    const date = new Date(year, month, day);
    if (!Number.isNaN(date.getTime()) && year >= 1980 && year <= new Date().getFullYear() + 1) {
      return date;
    }
  }

  // DD-MMM-YYYY or DD MMM YYYY
  const dMonY = trimmed.match(/^(\d{1,2})[-\s]([A-Za-z]{3,9})[-\s,]?(\d{4})$/);
  if (dMonY) {
    const date = new Date(`${dMonY[1]} ${dMonY[2]} ${dMonY[3]}`);
    const year = date.getFullYear();
    if (!Number.isNaN(date.getTime()) && year >= 1980 && year <= new Date().getFullYear() + 1) {
      return date;
    }
  }

  return null;
}

function detectBureau(text: string): { bureau: string; detected: boolean } {
  const upper = text.toUpperCase();
  if (upper.includes("CIBIL") || upper.includes("TRANSUNION")) return { bureau: "CIBIL", detected: true };
  if (upper.includes("EXPERIAN")) return { bureau: "Experian", detected: true };
  if (upper.includes("EQUIFAX")) return { bureau: "Equifax", detected: true };
  if (upper.includes("CRIF") || upper.includes("HIGH MARK")) return { bureau: "CRIF High Mark", detected: true };
  return { bureau: "CIBIL", detected: false };
}

function extractScore(lines: string[], fullText: string): { score: number; detected: boolean } {
  const scoreLabelRegex =
    /(?:cibil\s*(?:transunion\s*)?score|experian\s*score|equifax\s*score|crif\s*(?:high\s*mark\s*)?score|credit\s*score|bureau\s*score|score\s*value|your\s*score)/i;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!scoreLabelRegex.test(line)) continue;

    // Inspect same line and up to 2 subsequent lines for a 3-digit score in [300, 900].
    const windowText = [line, lines[i + 1] ?? "", lines[i + 2] ?? ""].join(" ");
    const cleaned = windowText.replace(/\b300\s*(?:-|to|–)\s*900\b/gi, " ");
    const matches = cleaned.match(/\b([3-8]\d{2}|900)\b/g);
    if (matches && matches.length > 0) {
      for (const candidate of matches) {
        const val = Number(candidate);
        if (val >= 300 && val <= 900) {
          return { score: val, detected: true };
        }
      }
    }
  }

  // Fallback pattern: "SCORE: 765" anywhere in document.
  const generic = fullText.replace(/\b300\s*(?:-|to|–)\s*900\b/gi, " ").match(/\bscore\s*[:\-]?\s*([3-8]\d{2}|900)\b/i);
  if (generic) {
    return { score: Number(generic[1]), detected: true };
  }

  return { score: 720, detected: false };
}

function extractPan(lines: string[], fullText: string): { pan: string; detected: boolean } {
  const panRegex = /\b([A-Z]{5}[0-9]{4}[A-Z])\b/;

  for (let i = 0; i < lines.length; i += 1) {
    if (/\b(?:pan|income\s*tax|tax\s*id)\b/i.test(lines[i])) {
      const windowText = `${lines[i]} ${lines[i + 1] ?? ""}`.toUpperCase();
      const match = windowText.match(panRegex);
      if (match) return { pan: match[1], detected: true };
    }
  }

  const anywhere = fullText.toUpperCase().match(panRegex);
  if (anywhere) return { pan: anywhere[1], detected: true };

  return { pan: "ABCDE1234F", detected: false };
}

function extractAmountsNearLabels(lines: string[], labelRegex: RegExp): number[] {
  const results: number[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (!labelRegex.test(lines[i])) continue;
    const windowText = `${lines[i]} ${lines[i + 1] ?? ""}`;
    const moneyMatches = windowText.match(/(?:₹|rs\.?|inr)?\s*(\d{1,3}(?:,\d{2,3})+|\d{4,9})/gi);
    if (!moneyMatches) continue;
    for (const token of moneyMatches) {
      const val = parseIndianNumber(token);
      if (val !== null && val > 0 && val < 500000000) {
        results.push(val);
        break;
      }
    }
  }
  return results;
}

function extractDebtAndUtilization(lines: string[], fullText: string): {
  utilization: number;
  utilizationDetected: boolean;
  debt: number;
  debtDetected: boolean;
} {
  let utilization: number | null = null;
  let debt: number | null = null;

  // Explicit utilization percentage
  const utilMatch = fullText.match(
    /(?:credit\s*(?:card\s*)?utilization|limit\s*utilized|utilization\s*ratio)\s*[:\-]?\s*(\d{1,3}(?:\.\d+)?)\s*%/i
  );
  if (utilMatch) {
    const val = Math.round(Number(utilMatch[1]));
    if (val >= 0 && val <= 100) utilization = val;
  }

  // Summary total balance / outstanding debt
  const summaryDebtMatches = extractAmountsNearLabels(
    lines,
    /(?:total\s*(?:current\s*)?(?:balance|outstanding)|outstanding\s*debt|aggregate\s*balance)/i
  );
  if (summaryDebtMatches.length > 0) {
    debt = summaryDebtMatches[0];
  } else {
    const accountBalances = extractAmountsNearLabels(lines, /\b(?:current\s*balance|balance\s*amount)\b/i);
    if (accountBalances.length > 0) {
      debt = accountBalances.reduce((sum, n) => sum + n, 0);
    }
  }

  // Compute utilization from total credit limit vs balance when explicit % is absent.
  if (utilization === null) {
    const limits = extractAmountsNearLabels(
      lines,
      /(?:total\s*credit\s*limit|credit\s*limit|high\s*credit|sanctioned\s*amount)/i
    );
    const totalLimit = limits.length > 0 ? limits.reduce((sum, n) => sum + n, 0) : 0;
    if (totalLimit > 0 && debt !== null && debt >= 0) {
      utilization = Math.min(100, Math.round((debt / totalLimit) * 100));
    }
  }

  return {
    utilization: utilization ?? 25,
    utilizationDetected: utilization !== null,
    debt: debt ?? 0,
    debtDetected: debt !== null,
  };
}

function extractPayments(lines: string[], fullText: string): {
  late3M: number;
  late6M: number;
  maxDpd: number;
  detected: boolean;
} {
  let detected = false;
  let maxDpd = 0;
  let late6M = 0;
  let late3M = 0;

  const explicitLate = fullText.match(/(?:late\s*payments?|delayed\s*payments?)\s*(?:\([^)]*\))?\s*[:\-]?\s*(\d{1,2})/i);
  if (explicitLate) {
    late6M = Number(explicitLate[1]);
    late3M = Math.min(late6M, Math.ceil(late6M / 2));
    detected = true;
  }

  const explicitDpd = fullText.match(/(?:max(?:imum)?\s*days\s*past\s*due|max\s*dpd|highest\s*dpd)\s*[:\-]?\s*(\d{1,3})/i);
  if (explicitDpd) {
    maxDpd = Number(explicitDpd[1]);
    detected = true;
  }

  // Scan DPD lines in CIBIL/Experian tables for non-zero numeric DPD entries (e.g. 030, 060, 090).
  let dpdLineCount = 0;
  const nonZeroDpds: number[] = [];
  for (const line of lines) {
    if (!/\b(?:dpd|days\s*past\s*due|payment\s*history|std|000)\b/i.test(line)) continue;
    dpdLineCount += 1;
    const tokens = line.match(/\b(0?[1-9]\d|[1-3]\d{2})\b/g);
    if (tokens) {
      for (const token of tokens) {
        const num = Number(token);
        if (num >= 1 && num <= 365) {
          nonZeroDpds.push(num);
        }
      }
    }
  }

  if (dpdLineCount > 0) {
    detected = true;
    if (nonZeroDpds.length > 0) {
      maxDpd = Math.max(maxDpd, ...nonZeroDpds);
      if (late6M === 0) {
        late6M = Math.min(6, nonZeroDpds.length);
        late3M = Math.min(3, Math.ceil(late6M / 2));
      }
    }
  }

  return { late3M, late6M, maxDpd, detected };
}

function extractInquiries(lines: string[], fullText: string): { count: number; detected: boolean } {
  const explicit6M = fullText.match(
    /(?:hard\s*)?(?:enquir(?:y|ies)|inquir(?:y|ies))\s*(?:in\s*(?:the\s*)?last\s*6\s*months?|\(6m\))\s*[:\-]?\s*(\d{1,2})/i
  );
  if (explicit6M) {
    return { count: Number(explicit6M[1]), detected: true };
  }

  const totalEnq = fullText.match(/(?:total\s*(?:credit\s*)?(?:enquiries|inquiries)|no\.?\s*of\s*enquiries)\s*[:\-]?\s*(\d{1,2})/i);
  if (totalEnq) {
    return { count: Math.min(20, Number(totalEnq[1])), detected: true };
  }

  // Count enquiry dates within last 6 months inside the Enquiry section.
  const enqStartIdx = lines.findIndex((line) => /\b(?:enquiry|enquiries|inquiry|inquiries)\b/i.test(line));
  if (enqStartIdx >= 0) {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    let recentCount = 0;

    for (let i = enqStartIdx; i < Math.min(lines.length, enqStartIdx + 60); i += 1) {
      const dateTokens = lines[i].match(/\b(?:\d{1,2}[-/]\d{1,2}[-/]\d{4}|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-\s][A-Za-z]{3}[-\s]\d{4})\b/g);
      if (!dateTokens) continue;
      for (const token of dateTokens) {
        const dt = parseDateCandidate(token);
        if (dt && dt >= sixMonthsAgo && dt <= new Date()) {
          recentCount += 1;
        }
      }
    }

    return { count: recentCount, detected: true };
  }

  return { count: 0, detected: false };
}

function extractCreditAgeYears(lines: string[], fullText: string): { years: number; detected: boolean } {
  const explicitAge = fullText.match(
    /(?:credit\s*(?:history\s*)?age|age\s*of\s*(?:credit|accounts)|credit\s*history\s*length)\s*[:\-]?\s*(\d{1,2})\s*(?:yrs?|years?)(?:\s*(\d{1,2})\s*(?:mos?|months?))?/i
  );
  if (explicitAge) {
    const yrs = Number(explicitAge[1]);
    const mos = explicitAge[2] ? Number(explicitAge[2]) : 0;
    return { years: Math.max(1, Number((yrs + mos / 12).toFixed(1))), detected: true };
  }

  // Find oldest account open / disbursed date
  const openDates: Date[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (!/(?:date\s*opened|opened\s*date|disbursed|account\s*open|open\s*date)/i.test(lines[i])) continue;
    const windowText = `${lines[i]} ${lines[i + 1] ?? ""}`;
    const dateTokens = windowText.match(/\b(?:\d{1,2}[-/]\d{1,2}[-/]\d{4}|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-\s][A-Za-z]{3}[-\s]\d{4})\b/g);
    if (!dateTokens) continue;
    for (const token of dateTokens) {
      const dt = parseDateCandidate(token);
      if (dt && dt <= new Date()) openDates.push(dt);
    }
  }

  if (openDates.length > 0) {
    const oldest = openDates.reduce((min, dt) => (dt < min ? dt : min), openDates[0]);
    const diffYears = (Date.now() - oldest.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
    return { years: Math.max(1, Number(diffYears.toFixed(1))), detected: true };
  }

  return { years: 3, detected: false };
}

function extractReportDate(lines: string[]): string {
  for (let i = 0; i < Math.min(lines.length, 40); i += 1) {
    if (!/(?:report\s*date|date\s*(?:of\s*report|generated)|as\s*of\s*date)/i.test(lines[i])) continue;
    const windowText = `${lines[i]} ${lines[i + 1] ?? ""}`;
    const match = windowText.match(/\b(?:\d{1,2}[-/]\d{1,2}[-/]\d{4}|\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-\s][A-Za-z]{3}[-\s]\d{4})\b/);
    if (match) {
      const parsed = parseDateCandidate(match[0]);
      if (parsed) return parsed.toISOString();
    }
  }
  return new Date().toISOString();
}

export async function parseCreditReportPdf(file: File, password?: string): Promise<ParsedPdfResult> {
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    password: password || undefined,
  });

  let pdf;
  try {
    pdf = await loadingTask.promise;
  } catch (err: unknown) {
    const maybeErr = err as { name?: string; code?: number };
    if (maybeErr?.name === "PasswordException") {
      if (maybeErr.code === 2) {
        throw new PdfPasswordError("incorrect");
      }
      throw new PdfPasswordError("required");
    }
    throw new Error("Could not read this PDF file. Make sure it is a valid, uncorrupted credit report PDF.");
  }

  const allLines: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    const chunks: TextChunk[] = [];
    for (const item of content.items) {
      if ("str" in item && item.str.trim()) {
        const transform = item.transform as number[];
        chunks.push({
          str: item.str.trim(),
          x: transform[4] ?? 0,
          y: transform[5] ?? 0,
        });
      }
    }

    // Sort top-to-bottom (higher Y first in PDF coordinates), then left-to-right.
    chunks.sort((a, b) => {
      if (Math.abs(a.y - b.y) > 3.5) return b.y - a.y;
      return a.x - b.x;
    });

    const pageLines: TextChunk[][] = [];
    for (const chunk of chunks) {
      const lastLine = pageLines[pageLines.length - 1];
      if (!lastLine || Math.abs(lastLine[0].y - chunk.y) > 3.5) {
        pageLines.push([chunk]);
      } else {
        lastLine.push(chunk);
      }
    }

    for (const row of pageLines) {
      row.sort((a, b) => a.x - b.x);
      const joined = row.map((c) => c.str).join(" ").replace(/\s+/g, " ").trim();
      if (joined) allLines.push(joined);
    }
  }

  const fullText = allLines.join("\n");
  if (!fullText.trim()) {
    throw new Error(
      "This PDF appears to be a scanned image without selectable text. You can enter your numbers directly in the Manual Entry tab."
    );
  }

  const bureauInfo = detectBureau(fullText);
  const scoreInfo = extractScore(allLines, fullText);
  const panInfo = extractPan(allLines, fullText);
  const debtUtil = extractDebtAndUtilization(allLines, fullText);
  const payments = extractPayments(allLines, fullText);
  const inquiries = extractInquiries(allLines, fullText);
  const age = extractCreditAgeYears(allLines, fullText);
  const reportDate = extractReportDate(allLines);

  const monthKey = reportDate.slice(0, 7);
  const baseReport: CreditReport = {
    requestId: `PDF-${Date.now().toString().slice(-6)}`,
    pan: panInfo.pan,
    bureau: bureauInfo.bureau,
    score: scoreInfo.score,
    riskBand: getScoreCategory(scoreInfo.score),
    scoreRange: { min: 300, max: 900 },
    riskFactors: {
      paymentBehaviour: {
        latePaymentsLast3Months: payments.late3M,
        latePaymentsLast6Months: payments.late6M,
        maxDaysPastDue: payments.maxDpd,
      },
      creditExposure: {
        creditUtilizationPercent: debtUtil.utilization,
        totalOutstandingDebt: debtUtil.debt,
      },
      creditActivity: {
        hardInquiriesLast6Months: inquiries.count,
      },
      creditHistory: {
        creditHistoryLengthYears: age.years,
      },
    },
    reportGeneratedAt: reportDate,
  };

  const breakdown = deriveScoreBreakdown(baseReport);
  const report: CreditReport = {
    ...baseReport,
    scoreBreakdown: breakdown,
    monthlySnapshots: [
      {
        month: monthKey,
        score: baseReport.score,
        weightedCompositePercent: breakdown.weightedCompositePercent,
        creditUtilizationPercent: debtUtil.utilization,
      },
    ],
  };

  return {
    report,
    detected: {
      score: scoreInfo.detected,
      pan: panInfo.detected,
      bureau: bureauInfo.detected,
      utilization: debtUtil.utilizationDetected,
      outstandingDebt: debtUtil.debtDetected,
      latePayments: payments.detected,
      inquiries: inquiries.detected,
      creditAge: age.detected,
    },
    pageCount: pdf.numPages,
    textPreview: fullText.slice(0, 4500),
  };
}
