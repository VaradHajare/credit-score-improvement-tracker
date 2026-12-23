import { useEffect, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import MetricCard from "../components/cards/MetricCard";
import ScoreHistoryChart from "../components/charts/ScoreHistoryChart";
import ReportEmptyState from "../components/common/ReportEmptyState";
import ScoreGauge from "../components/dashboard/ScoreGauge";
import AppShell from "../components/layout/AppShell";
import { useCredit } from "../context/CreditContext";
import {
  deriveScoreBreakdown,
  formatCurrency,
  formatDate,
  formatSnapshotMonth,
  generateActionPlan,
  generateScoreExplanation,
  generateScoreHistory,
  getCreditAgeStatus,
  getDebtStatus,
  getInquiryStatus,
  getLatePaymentStatus,
  getScoreCategory,
  getUtilizationStatus,
} from "../utils/scoreUtils";

function Dashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { report, reportSource, loadingReport, reportError, loadDemoReport } = useCredit();
  const isRealReport = reportSource === "uploaded" || reportSource === "manual";

  useEffect(() => {
    if (searchParams.get("demo") === "1" && !report && !loadingReport) {
      void loadDemoReport().finally(() => {
        setSearchParams({}, { replace: true });
      });
    }
  }, [loadDemoReport, loadingReport, report, searchParams, setSearchParams]);

  const explanations = useMemo(() => {
    if (!report) return [];
    return generateScoreExplanation(report.riskFactors);
  }, [report]);

  const actionPlan = useMemo(() => {
    if (!report) return [];
    return generateActionPlan(report);
  }, [report]);

  const breakdown = useMemo(() => {
    if (!report) return null;
    return deriveScoreBreakdown(report);
  }, [report]);

  const hasBureauSnapshots = Boolean(report?.monthlySnapshots && report.monthlySnapshots.length > 0);

  const historyData = useMemo(() => {
    if (!report) return [];
    if (report.monthlySnapshots && report.monthlySnapshots.length > 0) {
      return report.monthlySnapshots.map((snapshot) => ({
        month: formatSnapshotMonth(snapshot.month),
        score: snapshot.score,
        utilization: snapshot.creditUtilizationPercent,
      }));
    }
    return generateScoreHistory(report.score, 6);
  }, [report]);

  const riskFactors = report?.riskFactors;
  const metrics = riskFactors
    ? [
        {
          label: "Credit Utilization",
          value: `${riskFactors.creditExposure.creditUtilizationPercent}%`,
          status: getUtilizationStatus(riskFactors.creditExposure.creditUtilizationPercent),
        },
        {
          label: "Hard Inquiries (6M)",
          value: `${riskFactors.creditActivity.hardInquiriesLast6Months}`,
          status: getInquiryStatus(riskFactors.creditActivity.hardInquiriesLast6Months),
        },
        {
          label: "Late Payments (6M)",
          value: `${riskFactors.paymentBehaviour.latePaymentsLast6Months}`,
          status: getLatePaymentStatus(riskFactors.paymentBehaviour.latePaymentsLast6Months),
        },
        {
          label: "Credit Age",
          value: `${riskFactors.creditHistory.creditHistoryLengthYears}y`,
          status: getCreditAgeStatus(riskFactors.creditHistory.creditHistoryLengthYears),
        },
        {
          label: "Outstanding Debt",
          value: formatCurrency(riskFactors.creditExposure.totalOutstandingDebt),
          status: getDebtStatus(riskFactors.creditExposure.totalOutstandingDebt),
        },
      ]
    : [];

  const breakdownItems = breakdown
    ? [
        { label: "Payment Behaviour", weight: "35%", value: breakdown.paymentBehaviourScore },
        { label: "Credit Utilization", weight: "30%", value: breakdown.creditUtilizationScore },
        { label: "Credit History", weight: "15%", value: breakdown.creditHistoryScore },
        { label: "Hard Inquiries", weight: "10%", value: breakdown.hardInquiryScore },
        { label: "Credit Mix", weight: "10%", value: breakdown.creditMixScore },
      ]
    : [];

  return (
    <AppShell>
      <section className="space-y-5">
        {reportError && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {reportError}
          </div>
        )}

        {!report && !loadingReport && <ReportEmptyState />}

        {loadingReport && !report && (
          <div className="glass rounded-2xl p-10 text-center text-slate-300">Fetching credit report...</div>
        )}

        {report && (
          <div className="space-y-5">
            {!isRealReport && (
              <div className="flex flex-col gap-3 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3.5 text-sm text-amber-100 sm:flex-row sm:items-center sm:justify-between">
                <p>
                  You&apos;re viewing sample bureau data. Upload your real CIBIL/Experian PDF (parsed privately in your
                  browser) or enter your actual figures to track your real score.
                </p>
                <Link
                  to="/credit-report"
                  className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl bg-blueGlow px-4 text-xs font-semibold text-slate-950 transition hover:brightness-110"
                >
                  Import Real Report →
                </Link>
              </div>
            )}

            <div className="grid gap-5 xl:grid-cols-[1.45fr_0.8fr]">
              <ScoreGauge score={report.score} min={report.scoreRange.min} max={report.scoreRange.max} />

              <aside className="glass flex flex-col justify-between rounded-2xl p-5 shadow-glass">
                <div>
                  <h3 className="mb-3 text-xl font-bold text-white">Quick Summary</h3>

                  <div className="space-y-2.5">
                    <div className="rounded-xl border border-stroke bg-panel/60 p-3">
                      <p className="text-xs text-slate-400">Score Category</p>
                      <p className="text-xl font-bold text-white">{getScoreCategory(report.score)}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-stroke bg-panel/60 p-3">
                        <p className="text-xs text-slate-400">Risk Band</p>
                        <p className="mt-0.5 text-base font-bold text-white">{report.riskBand}</p>
                      </div>
                      <div className="rounded-xl border border-stroke bg-panel/60 p-3">
                        <p className="text-xs text-slate-400">Bureau</p>
                        <p className="mt-0.5 text-base font-bold text-white">{report.bureau}</p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-stroke bg-panel/60 p-3">
                      <p className="text-xs text-slate-400">Last Updated</p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-200">
                        {formatDate(report.reportGeneratedAt)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex gap-2.5">
                  <Link
                    to="/score-simulator"
                    className="flex h-10 flex-1 items-center justify-center rounded-xl bg-blueGlow px-3 text-xs font-semibold text-slate-950 transition hover:brightness-110"
                  >
                    Simulate Score
                  </Link>
                  <Link
                    to="/credit-report"
                    className="flex h-10 flex-1 items-center justify-center rounded-xl border border-stroke bg-panel/70 px-3 text-xs font-semibold text-slate-200 transition hover:border-blueGlow hover:text-white"
                  >
                    Full Report
                  </Link>
                </div>
              </aside>
            </div>

            {metrics.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                {metrics.map((metric) => (
                  <MetricCard key={metric.label} label={metric.label} value={metric.value} status={metric.status} />
                ))}
              </div>
            )}

            {breakdown && (
              <div className="glass rounded-2xl p-5 shadow-glass">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xl font-bold text-white">Score Factors Breakdown</h3>
                    <p className="text-sm text-slate-400">How each bureau pillar contributes to your overall score</p>
                  </div>
                  <div className="rounded-xl border border-stroke bg-panel/70 px-3.5 py-2 text-right">
                    <p className="text-[11px] uppercase tracking-wider text-slate-400">Weighted Composite</p>
                    <p className="text-lg font-bold text-emerald-300 tabular-nums">
                      {breakdown.weightedCompositePercent}%
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
                  {breakdownItems.map((item) => {
                    const barColor =
                      item.value >= 80 ? "bg-emerald-400" : item.value >= 65 ? "bg-amber-400" : "bg-rose-400";
                    return (
                      <div key={item.label} className="rounded-xl border border-stroke bg-panel/55 p-3.5">
                        <div className="flex items-center justify-between text-xs text-slate-400">
                          <span>{item.label}</span>
                          <span>{item.weight}</span>
                        </div>
                        <p className="mt-2 text-2xl font-bold text-white tabular-nums">{item.value}/100</p>
                        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                            style={{ width: `${Math.min(100, Math.max(0, item.value))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid gap-5 lg:grid-cols-2">
              <div className="glass rounded-2xl p-5 shadow-glass">
                <h3 className="mb-4 text-xl font-bold text-white">Score Explanation</h3>
                <ul className="space-y-3">
                  {explanations.map((item) => (
                    <li
                      key={item}
                      className="rounded-xl border border-stroke bg-panel/55 p-3.5 text-sm leading-relaxed text-slate-200"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="glass rounded-2xl p-5 shadow-glass">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h3 className="text-xl font-bold text-white">Improvement Plan</h3>
                  <Link
                    to="/score-simulator"
                    className="text-xs font-semibold text-emerald-300 transition hover:text-emerald-200"
                  >
                    Test in simulator →
                  </Link>
                </div>

                <ul className="space-y-3">
                  {actionPlan.map((step) => (
                    <li key={step.id} className="rounded-xl border border-stroke bg-panel/55 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-white">{step.title}</p>
                        <span className="shrink-0 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                          {step.impact}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{step.detail}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <ScoreHistoryChart data={historyData} isBureauHistory={hasBureauSnapshots} />
          </div>
        )}
      </section>
    </AppShell>
  );
}

export default Dashboard;
