import { useMemo, useState } from "react";
import ReportEmptyState from "../components/common/ReportEmptyState";
import AppShell from "../components/layout/AppShell";
import { useCredit } from "../context/CreditContext";
import { extractCreditReportFromJson, parseCreditReportDocument } from "../services/ocrApi";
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

function CreditReport() {
  const { report, applyUploadedReport } = useCredit();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parsedJson, setParsedJson] = useState<string | null>(null);
  const [parsedReport, setParsedReport] = useState<CreditReportModel | null>(null);
  const [appliedNotice, setAppliedNotice] = useState(false);
  const [copied, setCopied] = useState(false);

  const breakdown = useMemo(() => (report ? deriveScoreBreakdown(report) : null), [report]);

  async function handleUpload() {
    if (!file) return;

    setLoading(true);
    setError(null);
    setParsedJson(null);
    setParsedReport(null);
    setAppliedNotice(false);

    try {
      const data = await parseCreditReportDocument(file);
      setParsedJson(JSON.stringify(data, null, 2));
      const normalized = extractCreditReportFromJson(data);
      if (normalized) {
        setParsedReport(normalized);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to parse the document.");
    } finally {
      setLoading(false);
    }
  }

  function handleApplyParsedReport() {
    if (!parsedReport) return;
    applyUploadedReport(parsedReport);
    setAppliedNotice(true);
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

  async function handleCopyJson() {
    if (!parsedJson) return;
    try {
      await navigator.clipboard.writeText(parsedJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted contexts.
    }
  }

  return (
    <AppShell>
      <section className="min-w-0 space-y-5">
        {report ? (
          <>
            <header className="glass rounded-2xl p-5 shadow-glass">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-2xl font-bold text-white">Bureau Credit Report</h1>
                    <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-0.5 text-xs font-semibold text-emerald-300">
                      {report.bureau} · {report.score} ({getScoreCategory(report.score)})
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-400">
                    Request ID <span className="font-mono text-slate-300">{report.requestId}</span> · PAN{" "}
                    <span className="font-mono text-slate-300">{report.pan}</span> · Generated{" "}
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
                  <h2 className="text-base font-bold text-white">Payment Behaviour</h2>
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
                  <h2 className="text-base font-bold text-white">Credit Exposure</h2>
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
                  <h2 className="text-base font-bold text-white">Credit Activity</h2>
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
                  <h2 className="text-base font-bold text-white">Credit History</h2>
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
                  <h2 className="text-lg font-bold text-white">Factor Scores</h2>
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

            {report.monthlySnapshots && report.monthlySnapshots.length > 0 && (
              <div className="glass rounded-2xl p-5 shadow-glass">
                <h2 className="mb-4 text-lg font-bold text-white">Monthly Bureau Snapshots</h2>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-stroke text-xs uppercase tracking-wider text-slate-400">
                        <th className="pb-3 font-medium">Month</th>
                        <th className="pb-3 font-medium">Score</th>
                        <th className="pb-3 font-medium">Change</th>
                        <th className="pb-3 font-medium">Composite</th>
                        <th className="pb-3 font-medium">Utilization</th>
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
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        ) : (
          <ReportEmptyState
            title="Load a credit report to inspect it"
            description="Fetch a bureau report by PAN, load the sample report, or import a credit report document below."
          />
        )}

        <div className="glass rounded-2xl p-5 shadow-glass">
          <div className="mb-4">
            <h2 className="text-lg font-bold text-white">Upload or Import Credit Report</h2>
            <p className="mt-1 text-sm text-slate-400">
              Upload an exported JSON report to load it immediately, or send a PDF/image report through the OCR parser.
            </p>
          </div>

          <div className="flex flex-col gap-4 md:flex-row md:items-end">
            <label className="flex flex-1 flex-col gap-2 text-sm text-slate-300">
              Select Document (.json, .pdf, .png, .jpg)
              <input
                type="file"
                accept=".json,.pdf,.jpg,.jpeg,.png,.webp"
                onChange={(event) => {
                  const selected = event.target.files?.[0] ?? null;
                  setFile(selected);
                  setError(null);
                  setAppliedNotice(false);
                }}
                className="rounded-xl border border-stroke bg-panel/70 px-4 py-2 text-sm text-white file:mr-4 file:rounded-lg file:border-0 file:bg-blueGlow file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-950"
              />
            </label>

            <button
              type="button"
              onClick={handleUpload}
              disabled={!file || loading}
              className="h-11 rounded-xl bg-blueGlow px-5 text-sm font-semibold text-slate-950 shadow-lg shadow-blueGlow/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Parsing..." : "Parse Report"}
            </button>
          </div>

          {file && <p className="mt-3 text-xs text-slate-400">Selected file: {file.name}</p>}

          {error && (
            <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}

          {appliedNotice && (
            <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
              Imported report is now active across your Dashboard, Alerts, and Score Simulator.
            </div>
          )}
        </div>

        {parsedJson && (
          <div className="glass min-w-0 rounded-2xl p-5 shadow-glass">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-white">Parsed Output</h3>
              <div className="flex gap-2">
                {parsedReport && (
                  <button
                    type="button"
                    onClick={handleApplyParsedReport}
                    className="h-9 rounded-xl bg-blueGlow px-3.5 text-xs font-semibold text-slate-950 transition hover:brightness-110"
                  >
                    Apply to Dashboard
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="h-9 rounded-xl border border-stroke bg-panel/70 px-3.5 text-xs font-semibold text-slate-200 transition hover:border-blueGlow"
                >
                  {copied ? "Copied" : "Copy JSON"}
                </button>
              </div>
            </div>
            <pre className="max-h-96 max-w-full overflow-auto rounded-xl border border-stroke bg-panel/70 p-4 text-xs text-slate-200">
              {parsedJson}
            </pre>
          </div>
        )}
      </section>
    </AppShell>
  );
}

export default CreditReport;
