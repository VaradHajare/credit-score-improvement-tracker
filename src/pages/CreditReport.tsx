import { FormEvent, useEffect, useMemo, useState } from "react";
import AppShell from "../components/layout/AppShell";
import { useCredit } from "../context/CreditContext";
import { parseUploadedCreditFile } from "../services/ocrApi";
import { PdfExtractionConfidence, PdfPasswordError } from "../services/pdfReportParser";
import { CreditReport as CreditReportModel } from "../types/credit.types";
import {
  deriveScoreBreakdown,
  formatCurrency,
  formatDate,
  formatSnapshotMonth,
  getCreditAgeStatus,
  getDebtStatus,
  getInquiryStatus,
  getLatePaymentStatus,
  getScoreCategory,
  getStatusStyle,
  getUtilizationStatus,
} from "../utils/scoreUtils";

type ImporterTab = "pdf" | "manual";

interface EditableReportFields {
  bureau: string;
  pan: string;
  score: string;
  utilizationPercent: string;
  totalOutstandingDebt: string;
  latePaymentsLast3Months: string;
  latePaymentsLast6Months: string;
  maxDaysPastDue: string;
  hardInquiriesLast6Months: string;
  creditHistoryLengthYears: string;
}

function reportToFields(report: CreditReportModel | null, fallbackPan: string): EditableReportFields {
  return {
    bureau: report?.bureau ?? "CIBIL",
    pan: report?.pan ?? fallbackPan ?? "",
    score: String(report?.score ?? 750),
    utilizationPercent: String(report?.riskFactors.creditExposure.creditUtilizationPercent ?? 25),
    totalOutstandingDebt: String(report?.riskFactors.creditExposure.totalOutstandingDebt ?? 0),
    latePaymentsLast3Months: String(report?.riskFactors.paymentBehaviour.latePaymentsLast3Months ?? 0),
    latePaymentsLast6Months: String(report?.riskFactors.paymentBehaviour.latePaymentsLast6Months ?? 0),
    maxDaysPastDue: String(report?.riskFactors.paymentBehaviour.maxDaysPastDue ?? 0),
    hardInquiriesLast6Months: String(report?.riskFactors.creditActivity.hardInquiriesLast6Months ?? 0),
    creditHistoryLengthYears: String(report?.riskFactors.creditHistory.creditHistoryLengthYears ?? 3),
  };
}

function fieldsToReport(fields: EditableReportFields, baseReport?: CreditReportModel | null): CreditReportModel {
  const score = Math.max(300, Math.min(900, Math.round(Number(fields.score) || 300)));
  const utilization = Math.max(0, Math.min(100, Math.round(Number(fields.utilizationPercent) || 0)));
  const debt = Math.max(0, Math.round(Number(fields.totalOutstandingDebt) || 0));
  const late3M = Math.max(0, Math.round(Number(fields.latePaymentsLast3Months) || 0));
  const late6M = Math.max(late3M, Math.round(Number(fields.latePaymentsLast6Months) || 0));
  const maxDpd = Math.max(0, Math.round(Number(fields.maxDaysPastDue) || 0));
  const inquiries = Math.max(0, Math.round(Number(fields.hardInquiriesLast6Months) || 0));
  const age = Math.max(0.5, Number((Number(fields.creditHistoryLengthYears) || 1).toFixed(1)));
  const normalizedPan = fields.pan.trim().toUpperCase() || "ABCDE1234F";
  const nowIso = new Date().toISOString();

  const assembled: CreditReportModel = {
    requestId: baseReport?.requestId ?? `USR-${Date.now().toString().slice(-6)}`,
    pan: normalizedPan,
    bureau: fields.bureau || "CIBIL",
    score,
    riskBand: getScoreCategory(score),
    scoreRange: { min: 300, max: 900 },
    riskFactors: {
      paymentBehaviour: {
        latePaymentsLast3Months: late3M,
        latePaymentsLast6Months: late6M,
        maxDaysPastDue: maxDpd,
      },
      creditExposure: {
        creditUtilizationPercent: utilization,
        totalOutstandingDebt: debt,
      },
      creditActivity: {
        hardInquiriesLast6Months: inquiries,
      },
      creditHistory: {
        creditHistoryLengthYears: age,
      },
    },
    monthlySnapshots: baseReport?.monthlySnapshots,
    reportGeneratedAt: nowIso,
  };

  return {
    ...assembled,
    scoreBreakdown: deriveScoreBreakdown(assembled),
  };
}

function CreditReport() {
  const { report, reportSource, pan, profile, applyUploadedReport, upsertMonthlySnapshot, removeMonthlySnapshot } =
    useCredit();

  const [activeTab, setActiveTab] = useState<ImporterTab>("pdf");
  const [file, setFile] = useState<File | null>(null);
  const [pdfPassword, setPdfPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  // Parsed PDF/JSON review state
  const [reviewFields, setReviewFields] = useState<EditableReportFields | null>(null);
  const [reviewBaseReport, setReviewBaseReport] = useState<CreditReportModel | null>(null);
  const [detectedFlags, setDetectedFlags] = useState<PdfExtractionConfidence | null>(null);
  const [pdfPageCount, setPdfPageCount] = useState<number | null>(null);
  const [pdfTextPreview, setPdfTextPreview] = useState<string | null>(null);
  const [showTextPreview, setShowTextPreview] = useState(false);

  // Manual entry form state
  const [manualFields, setManualFields] = useState<EditableReportFields>(() =>
    reportToFields(report, profile?.pan || pan || "")
  );

  // Monthly snapshot logger state
  const currentMonthDefault = new Date().toISOString().slice(0, 7);
  const [snapMonth, setSnapMonth] = useState(currentMonthDefault);
  const [snapScore, setSnapScore] = useState(String(report?.score ?? 750));
  const [snapUtil, setSnapUtil] = useState(
    String(report?.riskFactors.creditExposure.creditUtilizationPercent ?? 25)
  );

  useEffect(() => {
    setManualFields(reportToFields(report, profile?.pan || pan || ""));
    if (report) {
      setSnapScore(String(report.score));
      setSnapUtil(String(report.riskFactors.creditExposure.creditUtilizationPercent));
    }
  }, [report, profile?.pan, pan]);

  const breakdown = useMemo(() => (report ? deriveScoreBreakdown(report) : null), [report]);
  const isRealReport = reportSource === "uploaded" || reportSource === "manual";

  async function runFileParse(selectedFile: File, passwordAttempt?: string) {
    setLoading(true);
    setError(null);
    setSuccessNotice(null);

    try {
      const parsed = await parseUploadedCreditFile(selectedFile, passwordAttempt);
      setNeedsPassword(false);

      if (parsed.kind === "pdf") {
        const { pdfResult } = parsed;
        const preferredPan = pdfResult.detected.pan
          ? pdfResult.report.pan
          : profile?.pan || pan || pdfResult.report.pan;
        const withPan = { ...pdfResult.report, pan: preferredPan };

        setReviewBaseReport(withPan);
        setReviewFields(reportToFields(withPan, preferredPan));
        setDetectedFlags(pdfResult.detected);
        setPdfPageCount(pdfResult.pageCount);
        setPdfTextPreview(pdfResult.textPreview);
        setShowTextPreview(false);
      } else if (parsed.report) {
        setReviewBaseReport(parsed.report);
        setReviewFields(reportToFields(parsed.report, parsed.report.pan));
        setDetectedFlags(null);
        setPdfPageCount(null);
        setPdfTextPreview(JSON.stringify(parsed.raw, null, 2));
        setShowTextPreview(false);
      } else {
        setError("The JSON file was valid, but did not contain the expected score and riskFactors fields.");
      }
    } catch (err) {
      if (err instanceof PdfPasswordError) {
        setNeedsPassword(true);
        setError(err.message);
      } else {
        setError(err instanceof Error ? err.message : "Unable to parse the selected file.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleParseSubmit(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    await runFileParse(file, pdfPassword.trim() || undefined);
  }

  function handleApplyReviewedReport(event: FormEvent) {
    event.preventDefault();
    if (!reviewFields) return;
    const finalized = fieldsToReport(reviewFields, reviewBaseReport);
    applyUploadedReport(finalized, "uploaded");
    setReviewFields(null);
    setReviewBaseReport(null);
    setDetectedFlags(null);
    setPdfTextPreview(null);
    setPdfPassword("");
    setFile(null);
    setSuccessNotice(
      `Saved your real ${finalized.bureau} report (score ${finalized.score}) to this browser and updated your Dashboard.`
    );
  }

  function handleManualSave(event: FormEvent) {
    event.preventDefault();
    const finalized = fieldsToReport(manualFields, report);
    applyUploadedReport(finalized, "manual");
    setSuccessNotice(
      `Saved your real ${finalized.bureau} figures (score ${finalized.score}). All charts, alerts, and simulator baselines are updated.`
    );
  }

  function handleAddSnapshot(event: FormEvent) {
    event.preventDefault();
    if (!report || !snapMonth) return;
    const parsedScore = Math.max(300, Math.min(900, Math.round(Number(snapScore) || report.score)));
    const parsedUtil = Math.max(0, Math.min(100, Math.round(Number(snapUtil) || 0)));
    const currentBreakdown = deriveScoreBreakdown({ ...report, score: parsedScore });

    upsertMonthlySnapshot({
      month: snapMonth,
      score: parsedScore,
      weightedCompositePercent: currentBreakdown.weightedCompositePercent,
      creditUtilizationPercent: parsedUtil,
    });
    setSuccessNotice(`Logged monthly snapshot for ${formatSnapshotMonth(snapMonth)} (score ${parsedScore}).`);
  }

  function handleDownloadReport() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `credit-report-${report.pan}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const renderConfidenceBadge = (detected: boolean | undefined) => {
    if (detected === undefined) return null;
    return detected ? (
      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
        Detected
      </span>
    ) : (
      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
        Check value
      </span>
    );
  };

  return (
    <AppShell>
      <section className="min-w-0 space-y-5">
        <div className="glass rounded-2xl p-5 shadow-glass">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-white">Real Credit Report Importer</h1>
              <p className="mt-1 text-sm text-slate-400">
                Upload your official CIBIL, Experian, Equifax, or CRIF PDF—parsed 100% locally in your browser—or enter
                your real credit numbers manually.
              </p>
            </div>

            <div className="inline-flex shrink-0 self-start rounded-xl border border-stroke bg-panel/70 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("pdf");
                  setError(null);
                }}
                className={[
                  "rounded-lg px-3.5 py-2 transition",
                  activeTab === "pdf" ? "bg-blueGlow text-slate-950" : "text-slate-300 hover:text-white",
                ].join(" ")}
              >
                Upload PDF / JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("manual");
                  setError(null);
                }}
                className={[
                  "rounded-lg px-3.5 py-2 transition",
                  activeTab === "manual" ? "bg-blueGlow text-slate-950" : "text-slate-300 hover:text-white",
                ].join(" ")}
              >
                Enter / Edit Manually
              </button>
            </div>
          </div>

          {successNotice && (
            <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
              {successNotice}
            </div>
          )}

          {activeTab === "pdf" ? (
            <div className="mt-5 space-y-4">
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-4 py-3 text-xs text-slate-300">
                <span className="font-semibold text-emerald-300">Private by design:</span> Your PDF is unlocked and
                parsed locally inside your browser using PDF.js. Neither your file nor its password is sent to any
                server.
              </div>

              <form onSubmit={handleParseSubmit} className="space-y-4">
                <div className="flex flex-col gap-4 md:flex-row md:items-end">
                  <label className="flex flex-1 flex-col gap-2 text-sm text-slate-300">
                    Choose official bureau PDF or exported JSON
                    <input
                      id="credit-report-file"
                      type="file"
                      accept=".pdf,.json"
                      onChange={(event) => {
                        const selected = event.target.files?.[0] ?? null;
                        setFile(selected);
                        setError(null);
                        setSuccessNotice(null);
                        setNeedsPassword(false);
                        setPdfPassword("");
                        setReviewFields(null);
                      }}
                      className="rounded-xl border border-stroke bg-panel/70 px-4 py-2 text-sm text-white file:mr-4 file:rounded-lg file:border-0 file:bg-blueGlow file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-950"
                    />
                  </label>

                  <button
                    id="parse-report-btn"
                    type="submit"
                    disabled={!file || loading}
                    className="h-11 shrink-0 rounded-xl bg-blueGlow px-5 text-sm font-semibold text-slate-950 shadow-lg shadow-blueGlow/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {loading ? "Reading PDF..." : needsPassword ? "Unlock & Parse" : "Parse Locally"}
                  </button>
                </div>

                {(needsPassword || pdfPassword.length > 0) && (
                  <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-4">
                    <label className="flex flex-col gap-2 text-sm font-medium text-amber-100">
                      PDF Password
                      <div className="flex gap-2">
                        <input
                          id="pdf-password-input"
                          type={showPassword ? "text" : "password"}
                          value={pdfPassword}
                          onChange={(e) => setPdfPassword(e.target.value)}
                          placeholder="e.g. DDMMYYYY or first 4 letters of name + DOB"
                          className="h-10 flex-1 rounded-xl border border-stroke bg-panel/90 px-3.5 text-sm text-white outline-none focus:border-blueGlow"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="h-10 rounded-xl border border-stroke bg-panel/80 px-3 text-xs font-medium text-slate-300 hover:text-white"
                        >
                          {showPassword ? "Hide" : "Show"}
                        </button>
                      </div>
                    </label>
                    <p className="mt-2 text-xs text-amber-200/80">
                      CIBIL/Experian/OneScore PDFs typically use your date of birth (DDMMYYYY) or PAN in uppercase.
                    </p>
                  </div>
                )}
              </form>

              {error && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                  {error}
                </div>
              )}

              {reviewFields && (
                <form
                  onSubmit={handleApplyReviewedReport}
                  className="mt-4 space-y-4 rounded-2xl border border-blueGlow/35 bg-panel/70 p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-white">Review Extracted Data</h2>
                      <p className="text-xs text-slate-400">
                        {pdfPageCount
                          ? `Scanned ${pdfPageCount} PDF page${pdfPageCount > 1 ? "s" : ""}. Verify or fine-tune any field below before saving.`
                          : "Verify the imported values before applying them to your dashboard."}
                      </p>
                    </div>
                    {pdfTextPreview && (
                      <button
                        type="button"
                        onClick={() => setShowTextPreview((prev) => !prev)}
                        className="rounded-xl border border-stroke bg-panel/80 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-blueGlow"
                      >
                        {showTextPreview ? "Hide Extracted Text" : "Inspect Extracted Text"}
                      </button>
                    )}
                  </div>

                  {showTextPreview && pdfTextPreview && (
                    <pre className="max-h-56 overflow-auto rounded-xl border border-stroke bg-midnight p-3 text-xs text-slate-300">
                      {pdfTextPreview}
                    </pre>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                      <span className="flex items-center justify-between">
                        Bureau {renderConfidenceBadge(detectedFlags?.bureau)}
                      </span>
                      <select
                        value={reviewFields.bureau}
                        onChange={(e) => setReviewFields({ ...reviewFields, bureau: e.target.value })}
                        className="h-10 rounded-xl border border-stroke bg-midnight px-3 text-sm text-white outline-none focus:border-blueGlow"
                      >
                        <option value="CIBIL">CIBIL</option>
                        <option value="Experian">Experian</option>
                        <option value="Equifax">Equifax</option>
                        <option value="CRIF High Mark">CRIF High Mark</option>
                      </select>
                    </label>

                    <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                      <span className="flex items-center justify-between">
                        Credit Score (300–900) {renderConfidenceBadge(detectedFlags?.score)}
                      </span>
                      <input
                        type="number"
                        min={300}
                        max={900}
                        required
                        value={reviewFields.score}
                        onChange={(e) => setReviewFields({ ...reviewFields, score: e.target.value })}
                        className="h-10 rounded-xl border border-stroke bg-midnight px-3 text-sm font-semibold text-white outline-none focus:border-blueGlow"
                      />
                    </label>

                    <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                      <span className="flex items-center justify-between">
                        PAN {renderConfidenceBadge(detectedFlags?.pan)}
                      </span>
                      <input
                        type="text"
                        maxLength={10}
                        value={reviewFields.pan}
                        onChange={(e) =>
                          setReviewFields({
                            ...reviewFields,
                            pan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10),
                          })
                        }
                        className="h-10 rounded-xl border border-stroke bg-midnight px-3 font-mono text-sm uppercase text-white outline-none focus:border-blueGlow"
                      />
                    </label>

                    <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                      <span className="flex items-center justify-between">
                        Credit Utilization (%) {renderConfidenceBadge(detectedFlags?.utilization)}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={reviewFields.utilizationPercent}
                        onChange={(e) => setReviewFields({ ...reviewFields, utilizationPercent: e.target.value })}
                        className="h-10 rounded-xl border border-stroke bg-midnight px-3 text-sm text-white outline-none focus:border-blueGlow"
                      />
                    </label>

                    <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                      <span className="flex items-center justify-between">
                        Outstanding Debt (₹) {renderConfidenceBadge(detectedFlags?.outstandingDebt)}
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={reviewFields.totalOutstandingDebt}
                        onChange={(e) => setReviewFields({ ...reviewFields, totalOutstandingDebt: e.target.value })}
                        className="h-10 rounded-xl border border-stroke bg-midnight px-3 text-sm text-white outline-none focus:border-blueGlow"
                      />
                    </label>

                    <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                      <span className="flex items-center justify-between">
                        Hard Inquiries (6M) {renderConfidenceBadge(detectedFlags?.inquiries)}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={reviewFields.hardInquiriesLast6Months}
                        onChange={(e) =>
                          setReviewFields({ ...reviewFields, hardInquiriesLast6Months: e.target.value })
                        }
                        className="h-10 rounded-xl border border-stroke bg-midnight px-3 text-sm text-white outline-none focus:border-blueGlow"
                      />
                    </label>

                    <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                      <span className="flex items-center justify-between">
                        Late Payments (6M) {renderConfidenceBadge(detectedFlags?.latePayments)}
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={24}
                        value={reviewFields.latePaymentsLast6Months}
                        onChange={(e) =>
                          setReviewFields({ ...reviewFields, latePaymentsLast6Months: e.target.value })
                        }
                        className="h-10 rounded-xl border border-stroke bg-midnight px-3 text-sm text-white outline-none focus:border-blueGlow"
                      />
                    </label>

                    <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                      <span>Max Days Past Due (DPD)</span>
                      <input
                        type="number"
                        min={0}
                        max={365}
                        value={reviewFields.maxDaysPastDue}
                        onChange={(e) => setReviewFields({ ...reviewFields, maxDaysPastDue: e.target.value })}
                        className="h-10 rounded-xl border border-stroke bg-midnight px-3 text-sm text-white outline-none focus:border-blueGlow"
                      />
                    </label>

                    <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                      <span className="flex items-center justify-between">
                        Credit Age (Years) {renderConfidenceBadge(detectedFlags?.creditAge)}
                      </span>
                      <input
                        type="number"
                        min={0.5}
                        max={50}
                        step={0.5}
                        value={reviewFields.creditHistoryLengthYears}
                        onChange={(e) =>
                          setReviewFields({ ...reviewFields, creditHistoryLengthYears: e.target.value })
                        }
                        className="h-10 rounded-xl border border-stroke bg-midnight px-3 text-sm text-white outline-none focus:border-blueGlow"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-3 pt-1">
                    <button
                      id="apply-reviewed-report-btn"
                      type="submit"
                      className="h-10 rounded-xl bg-blueGlow px-5 text-sm font-semibold text-slate-950 transition hover:brightness-110"
                    >
                      Save & Apply Real Report
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewFields(null)}
                      className="h-10 rounded-xl border border-stroke bg-panel/70 px-4 text-sm font-medium text-slate-300 hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <form onSubmit={handleManualSave} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                  Bureau
                  <select
                    value={manualFields.bureau}
                    onChange={(e) => setManualFields({ ...manualFields, bureau: e.target.value })}
                    className="h-10 rounded-xl border border-stroke bg-panel/70 px-3 text-sm text-white outline-none focus:border-blueGlow"
                  >
                    <option value="CIBIL">CIBIL</option>
                    <option value="Experian">Experian</option>
                    <option value="Equifax">Equifax</option>
                    <option value="CRIF High Mark">CRIF High Mark</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                  Credit Score (300–900)
                  <input
                    id="manual-score"
                    type="number"
                    min={300}
                    max={900}
                    required
                    value={manualFields.score}
                    onChange={(e) => setManualFields({ ...manualFields, score: e.target.value })}
                    className="h-10 rounded-xl border border-stroke bg-panel/70 px-3 text-sm font-semibold text-white outline-none focus:border-blueGlow"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                  PAN
                  <input
                    id="manual-pan"
                    type="text"
                    maxLength={10}
                    placeholder="ABCDE1234F"
                    value={manualFields.pan}
                    onChange={(e) =>
                      setManualFields({
                        ...manualFields,
                        pan: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10),
                      })
                    }
                    className="h-10 rounded-xl border border-stroke bg-panel/70 px-3 font-mono text-sm uppercase text-white outline-none focus:border-blueGlow"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                  Credit Utilization (%)
                  <input
                    id="manual-util"
                    type="number"
                    min={0}
                    max={100}
                    value={manualFields.utilizationPercent}
                    onChange={(e) => setManualFields({ ...manualFields, utilizationPercent: e.target.value })}
                    className="h-10 rounded-xl border border-stroke bg-panel/70 px-3 text-sm text-white outline-none focus:border-blueGlow"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                  Total Outstanding Debt (₹)
                  <input
                    id="manual-debt"
                    type="number"
                    min={0}
                    value={manualFields.totalOutstandingDebt}
                    onChange={(e) => setManualFields({ ...manualFields, totalOutstandingDebt: e.target.value })}
                    className="h-10 rounded-xl border border-stroke bg-panel/70 px-3 text-sm text-white outline-none focus:border-blueGlow"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                  Hard Inquiries (Last 6M)
                  <input
                    id="manual-inquiries"
                    type="number"
                    min={0}
                    max={50}
                    value={manualFields.hardInquiriesLast6Months}
                    onChange={(e) => setManualFields({ ...manualFields, hardInquiriesLast6Months: e.target.value })}
                    className="h-10 rounded-xl border border-stroke bg-panel/70 px-3 text-sm text-white outline-none focus:border-blueGlow"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                  Late Payments (Last 3M)
                  <input
                    type="number"
                    min={0}
                    max={12}
                    value={manualFields.latePaymentsLast3Months}
                    onChange={(e) => setManualFields({ ...manualFields, latePaymentsLast3Months: e.target.value })}
                    className="h-10 rounded-xl border border-stroke bg-panel/70 px-3 text-sm text-white outline-none focus:border-blueGlow"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                  Late Payments (Last 6M)
                  <input
                    type="number"
                    min={0}
                    max={24}
                    value={manualFields.latePaymentsLast6Months}
                    onChange={(e) => setManualFields({ ...manualFields, latePaymentsLast6Months: e.target.value })}
                    className="h-10 rounded-xl border border-stroke bg-panel/70 px-3 text-sm text-white outline-none focus:border-blueGlow"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-xs text-slate-300">
                  Credit History Age (Years)
                  <input
                    type="number"
                    min={0.5}
                    max={50}
                    step={0.5}
                    value={manualFields.creditHistoryLengthYears}
                    onChange={(e) => setManualFields({ ...manualFields, creditHistoryLengthYears: e.target.value })}
                    className="h-10 rounded-xl border border-stroke bg-panel/70 px-3 text-sm text-white outline-none focus:border-blueGlow"
                  />
                </label>
              </div>

              <button
                id="save-manual-report-btn"
                type="submit"
                className="h-11 rounded-xl bg-blueGlow px-6 text-sm font-semibold text-slate-950 shadow-lg shadow-blueGlow/25 transition hover:brightness-110"
              >
                Save My Real Report
              </button>
            </form>
          )}
        </div>

        {report && (
          <>
            <header className="glass rounded-2xl p-5 shadow-glass">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-xl font-bold text-white">Active Credit Report</h2>
                    <span
                      className={[
                        "rounded-full border px-3 py-0.5 text-xs font-semibold",
                        isRealReport
                          ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                          : "border-amber-400/35 bg-amber-500/15 text-amber-200",
                      ].join(" ")}
                    >
                      {report.bureau} · {report.score} ({getScoreCategory(report.score)})
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-400">
                    Request ID <span className="font-mono text-slate-300">{report.requestId}</span> · PAN{" "}
                    <span className="font-mono text-slate-300">{report.pan}</span> · Updated{" "}
                    {formatDate(report.reportGeneratedAt)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={handleDownloadReport}
                    className="h-10 rounded-xl border border-stroke bg-panel/70 px-4 text-xs font-semibold text-slate-200 transition hover:border-blueGlow hover:text-white"
                  >
                    Export JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="h-10 rounded-xl bg-blueGlow px-4 text-xs font-semibold text-slate-950 transition hover:brightness-110"
                  >
                    Print Report
                  </button>
                </div>
              </div>
            </header>

            <div className="grid gap-4 md:grid-cols-2">
              <article className="glass rounded-2xl p-5 shadow-glass">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white">Payment Behaviour</h3>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getStatusStyle(
                      getLatePaymentStatus(report.riskFactors.paymentBehaviour.latePaymentsLast6Months)
                    )}`}
                  >
                    {getLatePaymentStatus(report.riskFactors.paymentBehaviour.latePaymentsLast6Months)}
                  </span>
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
                  <div className="rounded-xl border border-stroke bg-panel/60 p-3">
                    <dt className="text-xs text-slate-400">Late (3M)</dt>
                    <dd className="mt-1 text-xl font-bold text-white tabular-nums">
                      {report.riskFactors.paymentBehaviour.latePaymentsLast3Months}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-stroke bg-panel/60 p-3">
                    <dt className="text-xs text-slate-400">Late (6M)</dt>
                    <dd className="mt-1 text-xl font-bold text-white tabular-nums">
                      {report.riskFactors.paymentBehaviour.latePaymentsLast6Months}
                    </dd>
                  </div>
                  <div className="rounded-xl border border-stroke bg-panel/60 p-3">
                    <dt className="text-xs text-slate-400">Max DPD</dt>
                    <dd className="mt-1 text-xl font-bold text-white tabular-nums">
                      {report.riskFactors.paymentBehaviour.maxDaysPastDue}d
                    </dd>
                  </div>
                </dl>
              </article>

              <article className="glass rounded-2xl p-5 shadow-glass">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white">Credit Exposure</h3>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getStatusStyle(
                      getUtilizationStatus(report.riskFactors.creditExposure.creditUtilizationPercent)
                    )}`}
                  >
                    {getUtilizationStatus(report.riskFactors.creditExposure.creditUtilizationPercent)}
                  </span>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-xl border border-stroke bg-panel/60 p-3">
                    <dt className="text-xs text-slate-400">Credit Utilization</dt>
                    <dd className="mt-1 text-xl font-bold text-white tabular-nums">
                      {report.riskFactors.creditExposure.creditUtilizationPercent}%
                    </dd>
                  </div>
                  <div className="rounded-xl border border-stroke bg-panel/60 p-3">
                    <dt className="text-xs text-slate-400">Outstanding Debt</dt>
                    <dd className="mt-1 text-xl font-bold text-white tabular-nums">
                      {formatCurrency(report.riskFactors.creditExposure.totalOutstandingDebt)}
                    </dd>
                  </div>
                </dl>
                <p className="mt-3 text-xs text-slate-400">
                  Debt load assessment:{" "}
                  <span className="font-semibold text-slate-200">
                    {getDebtStatus(report.riskFactors.creditExposure.totalOutstandingDebt)}
                  </span>
                </p>
              </article>

              <article className="glass rounded-2xl p-5 shadow-glass">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white">Credit Activity</h3>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getStatusStyle(
                      getInquiryStatus(report.riskFactors.creditActivity.hardInquiriesLast6Months)
                    )}`}
                  >
                    {getInquiryStatus(report.riskFactors.creditActivity.hardInquiriesLast6Months)}
                  </span>
                </div>
                <div className="mt-4 rounded-xl border border-stroke bg-panel/60 p-3.5">
                  <p className="text-xs text-slate-400">Hard Inquiries (Last 6 Months)</p>
                  <p className="mt-1 text-2xl font-bold text-white tabular-nums">
                    {report.riskFactors.creditActivity.hardInquiriesLast6Months}
                  </p>
                </div>
              </article>

              <article className="glass rounded-2xl p-5 shadow-glass">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white">Credit History</h3>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getStatusStyle(
                      getCreditAgeStatus(report.riskFactors.creditHistory.creditHistoryLengthYears)
                    )}`}
                  >
                    {getCreditAgeStatus(report.riskFactors.creditHistory.creditHistoryLengthYears)}
                  </span>
                </div>
                <div className="mt-4 rounded-xl border border-stroke bg-panel/60 p-3.5">
                  <p className="text-xs text-slate-400">Credit History Length</p>
                  <p className="mt-1 text-2xl font-bold text-white tabular-nums">
                    {report.riskFactors.creditHistory.creditHistoryLengthYears}{" "}
                    <span className="text-sm font-normal text-slate-400">years</span>
                  </p>
                </div>
              </article>
            </div>

            {breakdown && (
              <div className="glass rounded-2xl p-5 shadow-glass">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-lg font-bold text-white">Factor Scores</h3>
                  <span className="text-sm font-semibold text-emerald-300 tabular-nums">
                    Composite {breakdown.weightedCompositePercent}%
                  </span>
                </div>
                <div className="space-y-3">
                  {[
                    { label: "Payment Behaviour (35%)", score: breakdown.paymentBehaviourScore },
                    { label: "Credit Utilization (30%)", score: breakdown.creditUtilizationScore },
                    { label: "Credit History Length (15%)", score: breakdown.creditHistoryScore },
                    { label: "Hard Inquiries (10%)", score: breakdown.hardInquiryScore },
                    { label: "Credit Mix (10%)", score: breakdown.creditMixScore },
                  ].map((row) => (
                    <div key={row.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-slate-300">
                        <span>{row.label}</span>
                        <span className="font-semibold text-white tabular-nums">{row.score} / 100</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-blueGlow transition-all duration-500"
                          style={{ width: `${Math.min(100, Math.max(0, row.score))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="glass rounded-2xl p-5 shadow-glass">
              <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                <div>
                  <h3 className="text-lg font-bold text-white">Monthly Score History</h3>
                  <p className="text-xs text-slate-400">
                    Log past or new monthly scores to track your real improvement trend over time.
                  </p>
                </div>
              </div>

              <form onSubmit={handleAddSnapshot} className="mb-5 grid gap-3 sm:grid-cols-4 sm:items-end">
                <label className="flex flex-col gap-1 text-xs text-slate-300">
                  Month
                  <input
                    type="month"
                    value={snapMonth}
                    onChange={(e) => setSnapMonth(e.target.value)}
                    required
                    className="h-10 rounded-xl border border-stroke bg-panel/70 px-3 text-sm text-white outline-none focus:border-blueGlow"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-slate-300">
                  Score (300–900)
                  <input
                    type="number"
                    min={300}
                    max={900}
                    value={snapScore}
                    onChange={(e) => setSnapScore(e.target.value)}
                    required
                    className="h-10 rounded-xl border border-stroke bg-panel/70 px-3 text-sm text-white outline-none focus:border-blueGlow"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-slate-300">
                  Utilization (%)
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={snapUtil}
                    onChange={(e) => setSnapUtil(e.target.value)}
                    required
                    className="h-10 rounded-xl border border-stroke bg-panel/70 px-3 text-sm text-white outline-none focus:border-blueGlow"
                  />
                </label>
                <button
                  type="submit"
                  className="h-10 rounded-xl border border-blueGlow/40 bg-blueGlow/15 px-4 text-xs font-semibold text-emerald-200 transition hover:bg-blueGlow/25"
                >
                  Log Month
                </button>
              </form>

              {report.monthlySnapshots && report.monthlySnapshots.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-stroke text-xs uppercase tracking-wider text-slate-400">
                        <th className="pb-3 font-medium">Month</th>
                        <th className="pb-3 font-medium">Score</th>
                        <th className="pb-3 font-medium">Change</th>
                        <th className="pb-3 font-medium">Composite</th>
                        <th className="pb-3 font-medium">Utilization</th>
                        <th className="pb-3 text-right font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stroke/50">
                      {report.monthlySnapshots.map((snap, idx) => {
                        const prev = idx > 0 ? report.monthlySnapshots![idx - 1] : null;
                        const delta = prev ? snap.score - prev.score : 0;
                        return (
                          <tr key={snap.month} className="text-slate-200">
                            <td className="py-3 font-medium text-white">{formatSnapshotMonth(snap.month)}</td>
                            <td className="py-3 font-bold tabular-nums">{snap.score}</td>
                            <td className="py-3 tabular-nums">
                              {idx === 0 ? (
                                <span className="text-slate-500">—</span>
                              ) : (
                                <span className={delta >= 0 ? "text-emerald-300" : "text-rose-300"}>
                                  {delta >= 0 ? `+${delta}` : delta}
                                </span>
                              )}
                            </td>
                            <td className="py-3 tabular-nums">{snap.weightedCompositePercent}%</td>
                            <td className="py-3 tabular-nums">{snap.creditUtilizationPercent}%</td>
                            <td className="py-3 text-right">
                              <button
                                type="button"
                                onClick={() => removeMonthlySnapshot(snap.month)}
                                className="text-xs text-slate-400 transition hover:text-rose-300"
                              >
                                Remove
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </AppShell>
  );
}

export default CreditReport;
