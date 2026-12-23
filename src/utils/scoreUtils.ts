import {
  ActionItem,
  AlertPreferences,
  CreditAlert,
  CreditReport,
  HistoryPoint,
  RiskFactors,
  ScoreBreakdown,
  ScoreCategory,
  SimulationFactorDelta,
  SimulationInputs,
  SimulationResult,
  StatusLevel,
} from "../types/credit.types";

export const DEMO_PAN = "ABCDE1234F";

export const DEFAULT_ALERT_PREFERENCES: AlertPreferences = {
  utilizationThreshold: 30,
  inquiryThreshold: 2,
  latePaymentAlerts: true,
  monthlyDigest: true,
};

export function getScoreCategory(score: number): ScoreCategory {
  if (score <= 579) return "Poor";
  if (score <= 669) return "Fair";
  if (score <= 739) return "Good";
  if (score <= 799) return "Very Good";
  return "Excellent";
}

export function getScoreColor(score: number): string {
  if (score <= 579) return "#ff4d4f";
  if (score <= 669) return "#ff9f43";
  if (score <= 739) return "#f5d442";
  if (score <= 799) return "#7ed957";
  return "#22c55e";
}

export function getUtilizationStatus(percent: number): StatusLevel {
  if (percent <= 30) return "Good";
  if (percent <= 50) return "Moderate";
  return "Risky";
}

export function getInquiryStatus(count: number): StatusLevel {
  if (count <= 1) return "Good";
  if (count <= 2) return "Moderate";
  return "Risky";
}

export function getLatePaymentStatus(count: number): StatusLevel {
  if (count === 0) return "Good";
  if (count <= 2) return "Moderate";
  return "Risky";
}

export function getCreditAgeStatus(years: number): StatusLevel {
  if (years >= 5) return "Good";
  if (years >= 3) return "Moderate";
  return "Risky";
}

export function getDebtStatus(debt: number): StatusLevel {
  if (debt <= 150000) return "Good";
  if (debt <= 350000) return "Moderate";
  return "Risky";
}

export function generateScoreExplanation(riskFactors: RiskFactors): string[] {
  const notes: string[] = [];
  const utilization = riskFactors.creditExposure.creditUtilizationPercent;
  const latePayments = riskFactors.paymentBehaviour.latePaymentsLast6Months;
  const inquiries = riskFactors.creditActivity.hardInquiriesLast6Months;
  const historyYears = riskFactors.creditHistory.creditHistoryLengthYears;

  if (utilization > 30) {
    notes.push(
      `Your credit utilization is ${utilization}%, above the 30% benchmark. Bringing balances down is one of the fastest ways to lift your score.`
    );
  }

  if (latePayments > 0) {
    notes.push(
      `You have ${latePayments} late payment${latePayments > 1 ? "s" : ""} recorded in the last 6 months (max ${riskFactors.paymentBehaviour.maxDaysPastDue} days past due). Consistent on-time payments will steadily rebuild momentum.`
    );
  }

  if (inquiries > 2) {
    notes.push(
      `${inquiries} hard inquiries in the last 6 months can signal elevated credit demand to lenders. Spacing out new applications helps stabilize your profile.`
    );
  }

  if (historyYears < 3) {
    notes.push(
      `Your credit history is ${historyYears} year${historyYears === 1 ? "" : "s"} old. Keeping your oldest credit line active will improve score stability over time.`
    );
  }

  if (notes.length === 0) {
    notes.push("Your profile shows strong repayment discipline, healthy utilization, and low overall credit risk.");
  }

  return notes;
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDate(date: string): string {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
}

export function formatSnapshotMonth(value: string): string {
  const parts = value.split("-");
  if (parts.length < 2) return value;
  const year = Number(parts[0]);
  const monthIndex = Number(parts[1]) - 1;
  if (Number.isNaN(year) || Number.isNaN(monthIndex)) return value;
  return new Date(year, monthIndex, 1).toLocaleString("en-US", { month: "short", year: "numeric" });
}

export function generateScoreHistory(currentScore: number, points = 6): HistoryPoint[] {
  const now = new Date();
  const baseline = Math.max(300, currentScore - (points - 1) * 7);

  return Array.from({ length: points }, (_, index) => {
    const month = new Date(now.getFullYear(), now.getMonth() - (points - 1 - index), 1);
    const isLast = index === points - 1;
    const growth = index * 7;
    const variance = isLast ? 0 : (index % 2 === 0 ? 1 : -1) * 2;
    const score = isLast ? currentScore : Math.min(900, Math.max(300, baseline + growth + variance));

    return {
      month: month.toLocaleString("en-US", { month: "short", year: "numeric" }),
      score,
    };
  });
}

export function getStatusStyle(status: StatusLevel): string {
  if (status === "Good") return "bg-emerald-500/15 text-emerald-300 border-emerald-400/35";
  if (status === "Moderate") return "bg-amber-500/15 text-amber-300 border-amber-400/35";
  return "bg-rose-500/15 text-rose-300 border-rose-400/35";
}

export function deriveScoreBreakdown(report: CreditReport): ScoreBreakdown {
  if (report.scoreBreakdown) return report.scoreBreakdown;

  const { paymentBehaviour, creditExposure, creditActivity, creditHistory } = report.riskFactors;
  const paymentBehaviourScore = Math.max(
    35,
    Math.min(100, 96 - paymentBehaviour.latePaymentsLast6Months * 11 - Math.round(paymentBehaviour.maxDaysPastDue / 6))
  );
  const creditUtilizationScore = Math.max(25, Math.min(100, Math.round(108 - creditExposure.creditUtilizationPercent * 0.85)));
  const creditHistoryScore = Math.max(30, Math.min(100, Math.round(45 + creditHistory.creditHistoryLengthYears * 7.5)));
  const hardInquiryScore = Math.max(35, Math.min(100, 98 - creditActivity.hardInquiriesLast6Months * 10));
  const creditMixScore = Math.max(50, Math.min(95, Math.round((report.score - 300) / 6.5)));
  const weightedCompositePercent = Number(
    (
      paymentBehaviourScore * 0.35 +
      creditUtilizationScore * 0.3 +
      creditHistoryScore * 0.15 +
      hardInquiryScore * 0.1 +
      creditMixScore * 0.1
    ).toFixed(1)
  );

  return {
    paymentBehaviourScore,
    creditUtilizationScore,
    creditHistoryScore,
    hardInquiryScore,
    creditMixScore,
    weightedCompositePercent,
  };
}

function hashPan(pan: string): number {
  let hash = 0;
  for (let i = 0; i < pan.length; i += 1) {
    hash = (hash * 31 + pan.charCodeAt(i)) % 100000;
  }
  return hash;
}

// Deterministic fallback report when the mock bureau endpoint has no fixture for a PAN.
export function buildFallbackReport(pan: string): CreditReport {
  const normalizedPan = pan.trim().toUpperCase() || DEMO_PAN;

  if (normalizedPan === DEMO_PAN) {
    return {
      requestId: "BR-20260224-001",
      pan: DEMO_PAN,
      bureau: "CIBIL",
      score: 769,
      riskBand: "Very Good",
      scoreRange: { min: 300, max: 900 },
      scoreBreakdown: {
        paymentBehaviourScore: 78,
        creditUtilizationScore: 76,
        creditHistoryScore: 72,
        hardInquiryScore: 92,
        creditMixScore: 80,
        weightedCompositePercent: 78.1,
      },
      riskFactors: {
        paymentBehaviour: {
          latePaymentsLast3Months: 1,
          latePaymentsLast6Months: 2,
          maxDaysPastDue: 30,
        },
        creditExposure: {
          creditUtilizationPercent: 38,
          totalOutstandingDebt: 245000,
        },
        creditActivity: {
          hardInquiriesLast6Months: 1,
        },
        creditHistory: {
          creditHistoryLengthYears: 4,
        },
      },
      monthlySnapshots: [
        { month: "2025-09", score: 732, weightedCompositePercent: 72.0, creditUtilizationPercent: 52 },
        { month: "2025-10", score: 741, weightedCompositePercent: 73.5, creditUtilizationPercent: 49 },
        { month: "2025-11", score: 748, weightedCompositePercent: 74.7, creditUtilizationPercent: 46 },
        { month: "2025-12", score: 755, weightedCompositePercent: 75.8, creditUtilizationPercent: 43 },
        { month: "2026-01", score: 763, weightedCompositePercent: 77.1, creditUtilizationPercent: 40 },
        { month: "2026-02", score: 769, weightedCompositePercent: 78.1, creditUtilizationPercent: 38 },
      ],
      reportGeneratedAt: new Date().toISOString(),
    };
  }

  const seed = hashPan(normalizedPan);
  const score = 620 + (seed % 195); // 620 - 814
  const utilization = 16 + (seed % 46); // 16% - 61%
  const late6M = score >= 760 ? 0 : seed % 3;
  const late3M = late6M > 0 ? Math.min(late6M, seed % 2) : 0;
  const maxDpd = late6M === 0 ? 0 : late6M === 1 ? 15 : 30;
  const inquiries = seed % 4;
  const historyYears = 2 + (seed % 8);
  const outstandingDebt = 65000 + (seed % 28) * 12500;

  const now = new Date();
  const monthlySnapshots = Array.from({ length: 6 }, (_, index) => {
    const dt = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
    const monthStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
    const stepScore = Math.max(300, Math.min(900, score - (5 - index) * 6));
    const stepUtil = Math.min(85, utilization + (5 - index) * 2);
    const composite = Number((60 + (stepScore - 550) * 0.08).toFixed(1));
    return {
      month: monthStr,
      score: stepScore,
      weightedCompositePercent: Math.max(40, Math.min(98, composite)),
      creditUtilizationPercent: stepUtil,
    };
  });

  const baseReport: CreditReport = {
    requestId: `BR-${now.toISOString().slice(0, 10).replace(/-/g, "")}-${String(seed % 900 + 100)}`,
    pan: normalizedPan,
    bureau: "CIBIL",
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
        totalOutstandingDebt: outstandingDebt,
      },
      creditActivity: {
        hardInquiriesLast6Months: inquiries,
      },
      creditHistory: {
        creditHistoryLengthYears: historyYears,
      },
    },
    monthlySnapshots,
    reportGeneratedAt: now.toISOString(),
  };

  return {
    ...baseReport,
    scoreBreakdown: deriveScoreBreakdown(baseReport),
  };
}

export function generateActionPlan(report: CreditReport): ActionItem[] {
  const items: ActionItem[] = [];
  const { creditExposure, paymentBehaviour, creditActivity, creditHistory } = report.riskFactors;

  if (creditExposure.creditUtilizationPercent > 30) {
    const excess = creditExposure.creditUtilizationPercent - 25;
    const estGain = Math.min(45, Math.max(12, Math.round(excess * 1.1)));
    items.push({
      id: "lower-utilization",
      title: `Bring utilization from ${creditExposure.creditUtilizationPercent}% below 30%`,
      detail: "Paying down revolving card balances before statement generation is the quickest lever to lift your score.",
      impact: `+${estGain} pts est.`,
      priority: creditExposure.creditUtilizationPercent > 50 ? "High" : "Medium",
    });
  }

  if (paymentBehaviour.latePaymentsLast6Months > 0) {
    items.push({
      id: "autopay-setup",
      title: "Enable Auto-Pay for minimum or full dues",
      detail: `You had ${paymentBehaviour.latePaymentsLast6Months} late payment${paymentBehaviour.latePaymentsLast6Months > 1 ? "s" : ""} in the past 6 months. Six consecutive on-time cycles noticeably reduce recency impact.`,
      impact: "+20 to +35 pts over 6M",
      priority: "High",
    });
  }

  if (creditActivity.hardInquiriesLast6Months >= 2) {
    items.push({
      id: "pause-inquiries",
      title: "Pause new credit applications for 90 days",
      detail: `You currently have ${creditActivity.hardInquiriesLast6Months} hard inquiries in the last 6 months. Letting existing inquiries age protects your approval odds.`,
      impact: "+8 to +15 pts",
      priority: creditActivity.hardInquiriesLast6Months > 2 ? "High" : "Medium",
    });
  }

  if (creditHistory.creditHistoryLengthYears < 5) {
    items.push({
      id: "keep-oldest-account",
      title: "Keep your oldest credit card open",
      detail: `Your average credit age is ${creditHistory.creditHistoryLengthYears} years. Avoid closing fee-free legacy cards so your history keeps lengthening.`,
      impact: "+10 to +18 pts long-term",
      priority: "Low",
    });
  }

  if (items.length === 0) {
    items.push({
      id: "maintain-habits",
      title: "Maintain sub-30% utilization and 100% on-time payments",
      detail: "Your credit profile is in great shape. Continue monitoring statements monthly to guard against unexpected spikes.",
      impact: "Score stability",
      priority: "Low",
    });
  }

  return items;
}

export function generateCreditAlerts(report: CreditReport, prefs: AlertPreferences): CreditAlert[] {
  const alerts: CreditAlert[] = [];
  const { creditExposure, paymentBehaviour, creditActivity, creditHistory } = report.riskFactors;

  if (creditExposure.creditUtilizationPercent > prefs.utilizationThreshold) {
    const isHigh = creditExposure.creditUtilizationPercent >= 50;
    alerts.push({
      id: `util-${report.pan}`,
      title: `Credit utilization at ${creditExposure.creditUtilizationPercent}%`,
      description: `Your utilization exceeds your ${prefs.utilizationThreshold}% alert threshold across ${formatCurrency(creditExposure.totalOutstandingDebt)} in total outstanding debt.`,
      severity: isHigh ? "high" : "medium",
      category: "Utilization",
      metricLabel: `${creditExposure.creditUtilizationPercent}% used`,
      recommendation: `Target bringing balances below ${prefs.utilizationThreshold}% before your next billing cycle closes.`,
      actionPath: "/score-simulator",
    });
  } else {
    alerts.push({
      id: `util-ok-${report.pan}`,
      title: "Utilization within target range",
      description: `At ${creditExposure.creditUtilizationPercent}%, your credit usage is safely under your ${prefs.utilizationThreshold}% threshold.`,
      severity: "positive",
      category: "Utilization",
      metricLabel: `${creditExposure.creditUtilizationPercent}% used`,
      recommendation: "Keep paying off balances ahead of statement dates to stay in the top utilization tier.",
    });
  }

  if (prefs.latePaymentAlerts && paymentBehaviour.latePaymentsLast6Months > 0) {
    alerts.push({
      id: `late-${report.pan}`,
      title: `${paymentBehaviour.latePaymentsLast6Months} late payment${paymentBehaviour.latePaymentsLast6Months > 1 ? "s" : ""} in last 6 months`,
      description: `Recorded up to ${paymentBehaviour.maxDaysPastDue} days past due (${paymentBehaviour.latePaymentsLast3Months} in the last 3 months). Payment history carries the largest weight in your score.`,
      severity: paymentBehaviour.latePaymentsLast3Months > 0 || paymentBehaviour.maxDaysPastDue >= 30 ? "high" : "medium",
      category: "Payments",
      metricLabel: `Max ${paymentBehaviour.maxDaysPastDue} DPD`,
      recommendation: "Set up automated standing instructions for at least the total due 3 days before every due date.",
      actionPath: "/score-simulator",
    });
  } else if (paymentBehaviour.latePaymentsLast6Months === 0) {
    alerts.push({
      id: `late-clear-${report.pan}`,
      title: "Clean 6-month payment record",
      description: "Zero missed or delayed payments were reported over the last 6 billing cycles.",
      severity: "positive",
      category: "Payments",
      metricLabel: "0 late",
      recommendation: "Continue your current payment schedule to keep this factor at peak strength.",
    });
  }

  if (creditActivity.hardInquiriesLast6Months >= prefs.inquiryThreshold) {
    alerts.push({
      id: `inq-${report.pan}`,
      title: `${creditActivity.hardInquiriesLast6Months} hard inquiries detected`,
      description: `Your recent credit checks have reached or crossed your threshold of ${prefs.inquiryThreshold} inquiries in 6 months.`,
      severity: creditActivity.hardInquiriesLast6Months >= 3 ? "high" : "medium",
      category: "Inquiries",
      metricLabel: `${creditActivity.hardInquiriesLast6Months} in 6M`,
      recommendation: "Check pre-approved offers with soft pulls before submitting formal loan or card applications.",
      actionPath: "/score-simulator",
    });
  }

  if (creditHistory.creditHistoryLengthYears < 3) {
    alerts.push({
      id: `age-${report.pan}`,
      title: "Developing credit history length",
      description: `Your bureau history spans ${creditHistory.creditHistoryLengthYears} years, which is still building maturity.`,
      severity: "medium",
      category: "Credit Age",
      metricLabel: `${creditHistory.creditHistoryLengthYears}y age`,
      recommendation: "Keep existing accounts open with small recurring usage rather than churning cards.",
    });
  }

  if (report.monthlySnapshots && report.monthlySnapshots.length >= 2) {
    const first = report.monthlySnapshots[0];
    const last = report.monthlySnapshots[report.monthlySnapshots.length - 1];
    const diff = last.score - first.score;
    if (diff > 0) {
      alerts.push({
        id: `trend-up-${report.pan}`,
        title: `Score gained +${diff} points over ${report.monthlySnapshots.length} months`,
        description: `Your score climbed from ${first.score} (${formatSnapshotMonth(first.month)}) to ${last.score} (${formatSnapshotMonth(last.month)}).`,
        severity: "positive",
        category: "Score Trend",
        metricLabel: `+${diff} pts`,
        recommendation: "Review your Credit Report breakdown to see which factors drove the biggest gains.",
        actionPath: "/credit-report",
      });
    } else if (diff < 0) {
      alerts.push({
        id: `trend-down-${report.pan}`,
        title: `Score dropped ${diff} points over ${report.monthlySnapshots.length} months`,
        description: `Your score moved from ${first.score} (${formatSnapshotMonth(first.month)}) to ${last.score} (${formatSnapshotMonth(last.month)}).`,
        severity: "high",
        category: "Score Trend",
        metricLabel: `${diff} pts`,
        recommendation: "Inspect recent utilization changes and late payment entries in your full report.",
        actionPath: "/credit-report",
      });
    }
  }

  return alerts;
}

export function simulateCreditScore(report: CreditReport, inputs: SimulationInputs): SimulationResult {
  const baseScore = report.score;
  const currentUtil = report.riskFactors.creditExposure.creditUtilizationPercent;
  const currentDebt = report.riskFactors.creditExposure.totalOutstandingDebt;
  const currentLate = report.riskFactors.paymentBehaviour.latePaymentsLast6Months;

  const factors: SimulationFactorDelta[] = [];

  // Utilization impact (non-linear: big reward for crossing below 30% and 15%, steep penalty above 50%)
  const utilScoreAt = (u: number) => {
    if (u <= 10) return 38;
    if (u <= 30) return 38 - (u - 10) * 0.7;
    if (u <= 50) return 24 - (u - 30) * 1.4;
    if (u <= 75) return -4 - (u - 50) * 1.6;
    return -44 - (u - 75) * 1.2;
  };
  const utilDelta = Math.round(utilScoreAt(inputs.utilizationPercent) - utilScoreAt(currentUtil));
  factors.push({
    label: "Credit Utilization",
    delta: utilDelta,
    detail: `${currentUtil}% → ${inputs.utilizationPercent}%`,
  });

  // Debt paydown effect (modest direct impact beyond utilization ratio)
  const debtRatioPaid = currentDebt > 0 ? Math.min(1, inputs.debtPaymentAmount / currentDebt) : 0;
  const debtDelta = Math.round(debtRatioPaid * 14);
  factors.push({
    label: "Debt Reduction",
    delta: debtDelta,
    detail: inputs.debtPaymentAmount > 0 ? `Pay down ${formatCurrency(inputs.debtPaymentAmount)}` : "No change",
  });

  // Payment behaviour (on-time streak vs simulated missed payments)
  const onTimeRecoveryBonus = currentLate > 0 ? 1.45 : 1;
  const onTimeGain = Math.round(Math.min(24, inputs.onTimeMonths * 2.5) * onTimeRecoveryBonus);
  const missedPenalty = inputs.missedPayments > 0 ? -(inputs.missedPayments * 42 + (inputs.missedPayments > 1 ? 15 : 0)) : 0;
  const paymentDelta = onTimeGain + missedPenalty;
  factors.push({
    label: "Payment Behaviour",
    delta: paymentDelta,
    detail:
      inputs.missedPayments > 0
        ? `${inputs.missedPayments} missed payment${inputs.missedPayments > 1 ? "s" : ""}`
        : inputs.onTimeMonths > 0
          ? `${inputs.onTimeMonths} consecutive on-time months`
          : "No change",
  });

  // Hard inquiries
  const inquiryDelta = -(inputs.additionalInquiries * 7);
  factors.push({
    label: "New Hard Inquiries",
    delta: inquiryDelta,
    detail:
      inputs.additionalInquiries > 0
        ? `+${inputs.additionalInquiries} new application${inputs.additionalInquiries > 1 ? "s" : ""}`
        : "No new applications",
  });

  // Credit age progression
  const historyDelta = Math.round(inputs.extraHistoryYears * 5.5);
  factors.push({
    label: "Credit History Age",
    delta: historyDelta,
    detail:
      inputs.extraHistoryYears > 0
        ? `+${inputs.extraHistoryYears} yr${inputs.extraHistoryYears > 1 ? "s" : ""} account age`
        : "Current age",
  });

  const rawDelta = factors.reduce((sum, item) => sum + item.delta, 0);
  const min = report.scoreRange?.min ?? 300;
  const max = report.scoreRange?.max ?? 900;
  const projectedScore = Math.max(min, Math.min(max, baseScore + rawDelta));

  return {
    baseScore,
    projectedScore,
    delta: projectedScore - baseScore,
    projectedCategory: getScoreCategory(projectedScore),
    factors,
  };
}
