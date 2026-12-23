import axios, { AxiosError } from "axios";
import { CreditReport, ReportSource } from "../types/credit.types";
import { buildFallbackReport } from "../utils/scoreUtils";

const bureauApi = axios.create({
  baseURL: import.meta.env.VITE_BUREAU_BASE_URL ?? "https://4d2ab22d-f915-495b-8055-e37c452d22cc.mock.pstmn.io",
  timeout: 10000,
  headers: {
    "Content-Type": "application/json",
  },
});

function shouldRetry(error: AxiosError): boolean {
  if (error.code === "ECONNABORTED") return true;
  if (!error.response) return true;
  return error.response.status >= 500;
}

export interface BureauReportResult {
  report: CreditReport;
  source: ReportSource;
}

export async function fetchCreditReportWithSource(pan: string, signal?: AbortSignal): Promise<BureauReportResult> {
  const sanitizedPan = pan.trim().toUpperCase();

  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(sanitizedPan)) {
    throw new Error("Please enter a valid 10-character PAN (e.g. ABCDE1234F).");
  }

  let attempt = 0;
  const maxAttempts = 2;

  while (attempt < maxAttempts) {
    try {
      const response = await bureauApi.get<CreditReport>(`/report/${sanitizedPan}`, { signal });
      if (response.data && typeof response.data.score === "number" && response.data.riskFactors) {
        return { report: response.data, source: "bureau" };
      }
      return { report: buildFallbackReport(sanitizedPan), source: "sample" };
    } catch (error) {
      attempt += 1;
      const axiosError = error as AxiosError;

      if (signal?.aborted) {
        throw new Error("Request cancelled.");
      }

      // Mock bureau server only carries select test PANs; fall back to a deterministic profile on 404 or outage.
      if (axiosError.response?.status === 404 || !shouldRetry(axiosError) || attempt >= maxAttempts) {
        return { report: buildFallbackReport(sanitizedPan), source: "sample" };
      }
    }
  }

  return { report: buildFallbackReport(sanitizedPan), source: "sample" };
}

export async function fetchCreditReport(pan: string, signal?: AbortSignal): Promise<CreditReport> {
  const result = await fetchCreditReportWithSource(pan, signal);
  return result.report;
}
