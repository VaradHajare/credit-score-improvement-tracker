import { useEffect, useMemo, useState } from "react";
import ReportEmptyState from "../components/common/ReportEmptyState";
import AppShell from "../components/layout/AppShell";
import { useCredit } from "../context/CreditContext";
import { SimulationInputs } from "../types/credit.types";
import { formatCurrency, getScoreCategory, getScoreColor, simulateCreditScore } from "../utils/scoreUtils";

function ScoreSimulator() {
  const { report } = useCredit();

  const defaultInputs = useMemo<SimulationInputs>(
    () => ({
      utilizationPercent: report?.riskFactors.creditExposure.creditUtilizationPercent ?? 35,
      debtPaymentAmount: 0,
      additionalInquiries: 0,
      onTimeMonths: 0,
      missedPayments: 0,
      extraHistoryYears: 0,
    }),
    [report]
  );

  const [inputs, setInputs] = useState<SimulationInputs>(defaultInputs);

  useEffect(() => {
    setInputs(defaultInputs);
  }, [defaultInputs]);

  const result = useMemo(() => {
    if (!report) return null;
    return simulateCreditScore(report, inputs);
  }, [report, inputs]);

  if (!report || !result) {
    return (
      <AppShell>
        <ReportEmptyState
          title="Load a report to run simulations"
          description="Test how paying down card balances, avoiding new inquiries, or building an on-time payment streak affects your score."
        />
      </AppShell>
    );
  }

  const maxDebt = report.riskFactors.creditExposure.totalOutstandingDebt;
  const currentUtil = report.riskFactors.creditExposure.creditUtilizationPercent;
  const minScore = report.scoreRange.min;
  const maxScore = report.scoreRange.max;
  const currentPct = ((result.baseScore - minScore) / (maxScore - minScore)) * 100;
  const projectedPct = ((result.projectedScore - minScore) / (maxScore - minScore)) * 100;
  const projectedColor = getScoreColor(result.projectedScore);

  const presets = [
    {
      label: "Reset",
      apply: () => setInputs(defaultInputs),
    },
    {
      label: "Drop utilization to 20%",
      apply: () =>
        setInputs({
          ...defaultInputs,
          utilizationPercent: Math.min(20, currentUtil),
          debtPaymentAmount: Math.round(maxDebt * 0.35),
        }),
    },
    {
      label: "6M on-time streak",
      apply: () =>
        setInputs({
          ...defaultInputs,
          onTimeMonths: 6,
          missedPayments: 0,
          utilizationPercent: Math.max(15, currentUtil - 10),
        }),
    },
    {
      label: "Apply for 2 new cards",
      apply: () =>
        setInputs({
          ...defaultInputs,
          additionalInquiries: 2,
        }),
    },
    {
      label: "Miss 1 payment",
      apply: () =>
        setInputs({
          ...defaultInputs,
          onTimeMonths: 0,
          missedPayments: 1,
        }),
    },
  ];

  return (
    <AppShell>
      <section className="space-y-5">
        <header className="glass rounded-2xl p-5 shadow-glass">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-white">Score Simulator</h1>
              <p className="mt-1 text-sm text-slate-400">
                Model credit decisions before you make them using your active {report.bureau} profile.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {presets.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={preset.apply}
                  className="rounded-xl border border-stroke bg-panel/70 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-blueGlow hover:text-white"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </header>

        <div className="grid gap-5 lg:grid-cols-[1.2fr_0.85fr]">
          <div className="glass space-y-6 rounded-2xl p-5 shadow-glass">
            <h2 className="text-lg font-bold text-white">Adjust Credit Factors</h2>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-sm">
                <label htmlFor="sim-utilization" className="font-medium text-slate-200">
                  Target Credit Utilization
                </label>
                <span className="shrink-0 whitespace-nowrap font-bold text-white tabular-nums">
                  {inputs.utilizationPercent}%{" "}
                  <span className="text-xs font-normal text-slate-400">(current {currentUtil}%)</span>
                </span>
              </div>
              <input
                id="sim-utilization"
                type="range"
                min={0}
                max={100}
                step={1}
                value={inputs.utilizationPercent}
                onChange={(e) => setInputs((prev) => ({ ...prev, utilizationPercent: Number(e.target.value) }))}
                className="w-full accent-[#3fbf9a]"
              />
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>0%</span>
                <span className="text-emerald-400">Ideal ≤ 30%</span>
                <span>100%</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-sm">
                <label htmlFor="sim-debt" className="font-medium text-slate-200">
                  Pay Down Outstanding Debt
                </label>
                <span className="shrink-0 whitespace-nowrap font-bold text-white tabular-nums">
                  {formatCurrency(inputs.debtPaymentAmount)}
                </span>
              </div>
              <input
                id="sim-debt"
                type="range"
                min={0}
                max={Math.max(10000, maxDebt)}
                step={5000}
                value={inputs.debtPaymentAmount}
                onChange={(e) => setInputs((prev) => ({ ...prev, debtPaymentAmount: Number(e.target.value) }))}
                className="w-full accent-[#3fbf9a]"
              />
              <div className="flex justify-between text-[11px] text-slate-500">
                <span>₹0</span>
                <span>Total debt: {formatCurrency(maxDebt)}</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-sm">
                <label htmlFor="sim-ontime" className="font-medium text-slate-200">
                  Consecutive On-Time Payment Months
                </label>
                <span className="shrink-0 whitespace-nowrap font-bold text-white tabular-nums">
                  {inputs.onTimeMonths} months
                </span>
              </div>
              <input
                id="sim-ontime"
                type="range"
                min={0}
                max={12}
                step={1}
                value={inputs.onTimeMonths}
                onChange={(e) =>
                  setInputs((prev) => ({
                    ...prev,
                    onTimeMonths: Number(e.target.value),
                    missedPayments: Number(e.target.value) > 0 ? 0 : prev.missedPayments,
                  }))
                }
                className="w-full accent-[#3fbf9a]"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-stroke bg-panel/60 p-4">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <label htmlFor="sim-inquiries" className="font-medium text-slate-200">
                    New Hard Inquiries
                  </label>
                  <span className="shrink-0 whitespace-nowrap font-bold text-white tabular-nums">
                    +{inputs.additionalInquiries}
                  </span>
                </div>
                <input
                  id="sim-inquiries"
                  type="range"
                  min={0}
                  max={6}
                  step={1}
                  value={inputs.additionalInquiries}
                  onChange={(e) => setInputs((prev) => ({ ...prev, additionalInquiries: Number(e.target.value) }))}
                  className="mt-3 w-full accent-amber-400"
                />
                <p className="mt-1.5 text-xs text-slate-400">New credit card or loan applications</p>
              </div>

              <div className="rounded-xl border border-stroke bg-panel/60 p-4">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <label htmlFor="sim-missed" className="font-medium text-slate-200">
                    Missed Payments (30+ DPD)
                  </label>
                  <span className="shrink-0 whitespace-nowrap font-bold text-rose-300 tabular-nums">
                    {inputs.missedPayments}
                  </span>
                </div>
                <input
                  id="sim-missed"
                  type="range"
                  min={0}
                  max={3}
                  step={1}
                  value={inputs.missedPayments}
                  onChange={(e) =>
                    setInputs((prev) => ({
                      ...prev,
                      missedPayments: Number(e.target.value),
                      onTimeMonths: Number(e.target.value) > 0 ? 0 : prev.onTimeMonths,
                    }))
                  }
                  className="mt-3 w-full accent-rose-400"
                />
                <p className="mt-1.5 text-xs text-slate-400">Simulates payment delinquency impact</p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-sm">
                <label htmlFor="sim-age" className="font-medium text-slate-200">
                  Additional Credit History Age
                </label>
                <span className="shrink-0 whitespace-nowrap font-bold text-white tabular-nums">
                  +{inputs.extraHistoryYears} yr{inputs.extraHistoryYears === 1 ? "" : "s"}
                </span>
              </div>
              <input
                id="sim-age"
                type="range"
                min={0}
                max={5}
                step={1}
                value={inputs.extraHistoryYears}
                onChange={(e) => setInputs((prev) => ({ ...prev, extraHistoryYears: Number(e.target.value) }))}
                className="w-full accent-[#3fbf9a]"
              />
            </div>
          </div>

          <aside className="glass flex flex-col justify-between rounded-2xl p-5 shadow-glass lg:sticky lg:top-24 lg:self-start">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-white">Projected Outcome</h2>
                <span
                  className={[
                    "rounded-full border px-3 py-1 text-xs font-bold tabular-nums",
                    result.delta > 0
                      ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                      : result.delta < 0
                        ? "border-rose-400/40 bg-rose-500/15 text-rose-300"
                        : "border-stroke bg-panel/70 text-slate-300",
                  ].join(" ")}
                >
                  {result.delta > 0 ? `+${result.delta}` : result.delta} pts
                </span>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-stroke bg-panel/60 p-4 text-center">
                  <p className="text-xs text-slate-400">Current Score</p>
                  <p className="mt-1 text-3xl font-extrabold text-slate-200 tabular-nums">{result.baseScore}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{getScoreCategory(result.baseScore)}</p>
                </div>
                <div className="rounded-xl border border-stroke bg-panel/80 p-4 text-center">
                  <p className="text-xs text-slate-400">Simulated Score</p>
                  <p className="mt-1 text-3xl font-extrabold tabular-nums" style={{ color: projectedColor }}>
                    {result.projectedScore}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold" style={{ color: projectedColor }}>
                    {result.projectedCategory}
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="absolute inset-y-0 left-0 rounded-full transition-all duration-300"
                    style={{ width: `${projectedPct}%`, backgroundColor: projectedColor }}
                  />
                  <div
                    className="absolute top-0 h-full w-1 bg-white/90"
                    style={{ left: `${currentPct}%` }}
                    title={`Current score: ${result.baseScore}`}
                  />
                </div>
                <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">
                  <span>{minScore}</span>
                  <span>Current marker: {result.baseScore}</span>
                  <span>{maxScore}</span>
                </div>
              </div>

              <div className="mt-6 space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Impact Breakdown</p>
                {result.factors.map((factor) => (
                  <div
                    key={factor.label}
                    className="flex items-center justify-between rounded-xl border border-stroke/80 bg-panel/55 px-3.5 py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-medium text-white">{factor.label}</p>
                      <p className="text-xs text-slate-400">{factor.detail}</p>
                    </div>
                    <span
                      className={[
                        "font-bold tabular-nums",
                        factor.delta > 0
                          ? "text-emerald-300"
                          : factor.delta < 0
                            ? "text-rose-300"
                            : "text-slate-500",
                      ].join(" ")}
                    >
                      {factor.delta > 0 ? `+${factor.delta}` : factor.delta}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <p className="mt-5 text-xs leading-relaxed text-slate-500">
              Estimates are directional and based on standard bureau weighting across utilization, repayment history,
              inquiries, and account age.
            </p>
          </aside>
        </div>
      </section>
    </AppShell>
  );
}

export default ScoreSimulator;
