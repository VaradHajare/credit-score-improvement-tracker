import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ReportEmptyState from "../components/common/ReportEmptyState";
import AppShell from "../components/layout/AppShell";
import { useCredit } from "../context/CreditContext";
import { AlertSeverity } from "../types/credit.types";

type FilterValue = "all" | AlertSeverity;

const severityMeta: Record<AlertSeverity, { label: string; badge: string }> = {
  high: {
    label: "High Priority",
    badge: "border-rose-400/40 bg-rose-500/15 text-rose-300",
  },
  medium: {
    label: "Watch",
    badge: "border-amber-400/40 bg-amber-500/15 text-amber-300",
  },
  positive: {
    label: "Positive",
    badge: "border-emerald-400/40 bg-emerald-500/15 text-emerald-300",
  },
};

function Alerts() {
  const { report, alerts, resolvedAlertIds, toggleResolveAlert, alertPrefs } = useCredit();
  const [filter, setFilter] = useState<FilterValue>("all");
  const [showResolved, setShowResolved] = useState(true);

  const filteredAlerts = useMemo(() => {
    return alerts.filter((item) => {
      if (filter !== "all" && item.severity !== filter) return false;
      if (!showResolved && resolvedAlertIds.includes(item.id)) return false;
      return true;
    });
  }, [alerts, filter, resolvedAlertIds, showResolved]);

  if (!report) {
    return (
      <AppShell>
        <ReportEmptyState
          title="Load a report to view credit alerts"
          description="Once a report is active, we flag utilization spikes, recent inquiries, payment issues, and positive milestones automatically."
        />
      </AppShell>
    );
  }

  const highCount = alerts.filter((a) => a.severity === "high" && !resolvedAlertIds.includes(a.id)).length;
  const mediumCount = alerts.filter((a) => a.severity === "medium" && !resolvedAlertIds.includes(a.id)).length;
  const positiveCount = alerts.filter((a) => a.severity === "positive").length;
  const resolvedCount = alerts.filter((a) => resolvedAlertIds.includes(a.id)).length;

  return (
    <AppShell>
      <section className="space-y-5">
        <header className="glass rounded-2xl p-5 shadow-glass">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-white">Credit Alerts</h1>
              <p className="mt-1 text-sm text-slate-400">
                Monitoring utilization above {alertPrefs.utilizationThreshold}% and inquiries at{" "}
                {alertPrefs.inquiryThreshold}+ in 6 months.
              </p>
            </div>
            <Link
              to="/settings"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-stroke bg-panel/70 px-4 text-xs font-semibold text-slate-200 transition hover:border-blueGlow hover:text-white"
            >
              Adjust Thresholds
            </Link>
          </div>
        </header>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="metric-chip rounded-xl p-4">
            <p className="text-xs text-slate-400">High Priority</p>
            <p className="mt-1.5 text-3xl font-bold text-rose-300 tabular-nums">{highCount}</p>
          </div>
          <div className="metric-chip rounded-xl p-4">
            <p className="text-xs text-slate-400">Watchlist Items</p>
            <p className="mt-1.5 text-3xl font-bold text-amber-300 tabular-nums">{mediumCount}</p>
          </div>
          <div className="metric-chip rounded-xl p-4">
            <p className="text-xs text-slate-400">Positive Milestones</p>
            <p className="mt-1.5 text-3xl font-bold text-emerald-300 tabular-nums">{positiveCount}</p>
          </div>
          <div className="metric-chip rounded-xl p-4">
            <p className="text-xs text-slate-400">Marked Resolved</p>
            <p className="mt-1.5 text-3xl font-bold text-slate-200 tabular-nums">{resolvedCount}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "all", label: `All (${alerts.length})` },
                { id: "high", label: "High Priority" },
                { id: "medium", label: "Watch" },
                { id: "positive", label: "Positive" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={[
                  "rounded-xl border px-3.5 py-2 text-xs font-semibold transition",
                  filter === tab.id
                    ? "border-blueGlow bg-blueGlow text-slate-950"
                    : "border-stroke bg-panel/70 text-slate-300 hover:border-slate-500 hover:text-white",
                ].join(" ")}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-300">
            <input
              type="checkbox"
              checked={showResolved}
              onChange={(e) => setShowResolved(e.target.checked)}
              className="h-4 w-4 rounded accent-[#3fbf9a]"
            />
            Show resolved items
          </label>
        </div>

        {filteredAlerts.length === 0 ? (
          <div className="glass rounded-2xl p-8 text-center text-sm text-slate-400">
            No alerts match the selected filter.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredAlerts.map((alert) => {
              const isResolved = resolvedAlertIds.includes(alert.id);
              const meta = severityMeta[alert.severity];

              return (
                <article
                  key={alert.id}
                  className={[
                    "glass rounded-2xl p-5 shadow-glass transition",
                    isResolved ? "opacity-65" : "",
                  ].join(" ")}
                >
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}>
                          {meta.label}
                        </span>
                        <span className="rounded-full border border-stroke bg-panel/80 px-2.5 py-0.5 text-[11px] text-slate-300">
                          {alert.category}
                        </span>
                        {alert.metricLabel && (
                          <span className="text-xs font-semibold text-slate-300">{alert.metricLabel}</span>
                        )}
                        {isResolved && (
                          <span className="rounded-full border border-slate-600 bg-slate-800 px-2.5 py-0.5 text-[11px] text-slate-300">
                            Resolved
                          </span>
                        )}
                      </div>

                      <h2 className="text-lg font-bold text-white">{alert.title}</h2>
                      <p className="text-sm leading-relaxed text-slate-300">{alert.description}</p>

                      <div className="rounded-xl border border-stroke/80 bg-panel/60 px-3.5 py-2.5 text-xs text-slate-300">
                        <span className="font-semibold text-emerald-300">Next step:</span> {alert.recommendation}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2 md:flex-col">
                      {alert.actionPath && (
                        <Link
                          to={alert.actionPath}
                          className="inline-flex h-9 items-center justify-center rounded-xl bg-blueGlow px-3.5 text-xs font-semibold text-slate-950 transition hover:brightness-110"
                        >
                          {alert.actionPath === "/score-simulator" ? "Simulate Fix" : "View Report"}
                        </Link>
                      )}
                      {alert.severity !== "positive" && (
                        <button
                          type="button"
                          onClick={() => toggleResolveAlert(alert.id)}
                          className="h-9 rounded-xl border border-stroke bg-panel/70 px-3.5 text-xs font-semibold text-slate-200 transition hover:border-blueGlow hover:text-white"
                        >
                          {isResolved ? "Reopen" : "Mark Resolved"}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </AppShell>
  );
}

export default Alerts;
