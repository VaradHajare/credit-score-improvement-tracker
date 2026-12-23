import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import AppShell from "../components/layout/AppShell";
import { useCredit } from "../context/CreditContext";
import { DEMO_PAN } from "../utils/scoreUtils";

function Settings() {
  const navigate = useNavigate();
  const {
    profile,
    userEmail,
    isAuthenticated,
    pan,
    report,
    loadingReport,
    alertPrefs,
    loadReportByPan,
    loadDemoReport,
    updateAlertPrefs,
    clearReportCache,
    logout,
  } = useCredit();

  const [panInput, setPanInput] = useState(pan || report?.pan || "");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [panError, setPanError] = useState<string | null>(null);

  const isPanValid = /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panInput.trim().toUpperCase());

  async function handleFetchPan(event: FormEvent) {
    event.preventDefault();
    if (!isPanValid) {
      setPanError("PAN must follow the 10-character format (e.g. ABCDE1234F).");
      return;
    }

    setPanError(null);
    setStatusMessage(null);
    try {
      const loaded = await loadReportByPan(panInput);
      setStatusMessage(`Loaded ${loaded.bureau} report for ${loaded.pan} (score ${loaded.score}).`);
    } catch (err) {
      setPanError(err instanceof Error ? err.message : "Unable to fetch report for that PAN.");
    }
  }

  async function handleLoadSample() {
    setPanError(null);
    setStatusMessage(null);
    try {
      const loaded = await loadDemoReport();
      setPanInput(DEMO_PAN);
      setStatusMessage(`Loaded sample ${loaded.bureau} report (${DEMO_PAN}).`);
    } catch (err) {
      setPanError(err instanceof Error ? err.message : "Unable to load sample report.");
    }
  }

  function handleExportJson() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `credit-report-${report.pan}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleLogout() {
    await logout();
    navigate("/", { replace: true });
  }

  return (
    <AppShell>
      <section className="space-y-5">
        <header className="glass rounded-2xl p-5 shadow-glass">
          <h1 className="text-2xl font-bold text-white">Settings</h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage your linked PAN, alert thresholds, and local session data.
          </p>
        </header>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="glass rounded-2xl p-5 shadow-glass">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Account Profile</h2>
              <span
                className={[
                  "rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                  isAuthenticated
                    ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                    : "border-stroke bg-panel/70 text-slate-300",
                ].join(" ")}
              >
                {isAuthenticated ? "Signed In" : "Preview Mode"}
              </span>
            </div>

            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between rounded-xl border border-stroke bg-panel/55 px-4 py-3">
                <dt className="text-slate-400">Name</dt>
                <dd className="font-semibold text-white">
                  {[profile?.firstName, profile?.lastName].filter(Boolean).join(" ") || "Guest User"}
                </dd>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stroke bg-panel/55 px-4 py-3">
                <dt className="text-slate-400">Email</dt>
                <dd className="font-semibold text-white">{profile?.email || userEmail || "Not linked"}</dd>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stroke bg-panel/55 px-4 py-3">
                <dt className="text-slate-400">Phone</dt>
                <dd className="font-semibold text-white">{profile?.phone || "Not provided"}</dd>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-stroke bg-panel/55 px-4 py-3">
                <dt className="text-slate-400">Active PAN</dt>
                <dd className="font-mono font-semibold text-emerald-300">
                  {report?.pan || profile?.pan || pan || "None"}
                </dd>
              </div>
            </dl>
          </div>

          <div className="glass rounded-2xl p-5 shadow-glass">
            <h2 className="text-lg font-bold text-white">Bureau Report Lookup</h2>
            <p className="mt-1 text-sm text-slate-400">
              Switch or re-fetch a credit report using any valid 10-character PAN.
            </p>

            <form onSubmit={handleFetchPan} className="mt-4 space-y-3">
              <label className="flex flex-col gap-1.5 text-sm text-slate-300">
                PAN Number
                <input
                  type="text"
                  value={panInput}
                  onChange={(e) => {
                    setPanInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10));
                    setPanError(null);
                  }}
                  maxLength={10}
                  placeholder={DEMO_PAN}
                  className="h-11 rounded-xl border border-stroke bg-panel/70 px-4 font-mono text-sm uppercase tracking-wider text-white outline-none transition focus:border-blueGlow"
                />
              </label>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="submit"
                  disabled={loadingReport}
                  className="h-10 rounded-xl bg-blueGlow px-4 text-xs font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-60"
                >
                  {loadingReport ? "Fetching..." : "Fetch Report"}
                </button>
                <button
                  type="button"
                  onClick={handleLoadSample}
                  disabled={loadingReport}
                  className="h-10 rounded-xl border border-stroke bg-panel/70 px-4 text-xs font-semibold text-slate-200 transition hover:border-blueGlow hover:text-white disabled:opacity-60"
                >
                  Use Sample ({DEMO_PAN})
                </button>
              </div>
            </form>

            {statusMessage && (
              <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
                {statusMessage}
              </div>
            )}

            {panError && (
              <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
                {panError}
              </div>
            )}
          </div>
        </div>

        <div className="glass rounded-2xl p-5 shadow-glass">
          <h2 className="text-lg font-bold text-white">Alert Preferences</h2>
          <p className="mt-1 text-sm text-slate-400">
            Changes apply immediately to your Alerts feed and are saved on this device.
          </p>

          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <div className="rounded-xl border border-stroke bg-panel/55 p-4">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="pref-util" className="font-medium text-white">
                  Utilization Warning Threshold
                </label>
                <span className="font-bold text-emerald-300 tabular-nums">{alertPrefs.utilizationThreshold}%</span>
              </div>
              <input
                id="pref-util"
                type="range"
                min={15}
                max={60}
                step={5}
                value={alertPrefs.utilizationThreshold}
                onChange={(e) => updateAlertPrefs({ utilizationThreshold: Number(e.target.value) })}
                className="mt-3 w-full accent-[#3fbf9a]"
              />
              <p className="mt-1.5 text-xs text-slate-400">
                Alert whenever credit utilization exceeds this percentage.
              </p>
            </div>

            <div className="rounded-xl border border-stroke bg-panel/55 p-4">
              <div className="flex items-center justify-between text-sm">
                <label htmlFor="pref-inq" className="font-medium text-white">
                  Hard Inquiry Limit (6M)
                </label>
                <span className="font-bold text-emerald-300 tabular-nums">{alertPrefs.inquiryThreshold}+</span>
              </div>
              <input
                id="pref-inq"
                type="range"
                min={1}
                max={5}
                step={1}
                value={alertPrefs.inquiryThreshold}
                onChange={(e) => updateAlertPrefs({ inquiryThreshold: Number(e.target.value) })}
                className="mt-3 w-full accent-[#3fbf9a]"
              />
              <p className="mt-1.5 text-xs text-slate-400">
                Trigger an inquiry alert when 6-month checks reach this count.
              </p>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-stroke bg-panel/55 p-4">
              <div>
                <p className="text-sm font-medium text-white">Late Payment Alerts</p>
                <p className="text-xs text-slate-400">Highlight any missed or delayed EMI/card payments.</p>
              </div>
              <input
                type="checkbox"
                checked={alertPrefs.latePaymentAlerts}
                onChange={(e) => updateAlertPrefs({ latePaymentAlerts: e.target.checked })}
                className="h-5 w-5 rounded accent-[#3fbf9a]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-stroke bg-panel/55 p-4">
              <div>
                <p className="text-sm font-medium text-white">Monthly Score Summary</p>
                <p className="text-xs text-slate-400">Include trend change highlights when new snapshots arrive.</p>
              </div>
              <input
                type="checkbox"
                checked={alertPrefs.monthlyDigest}
                onChange={(e) => updateAlertPrefs({ monthlyDigest: e.target.checked })}
                className="h-5 w-5 rounded accent-[#3fbf9a]"
              />
            </label>
          </div>
        </div>

        <div className="glass rounded-2xl p-5 shadow-glass">
          <h2 className="text-lg font-bold text-white">Data & Session</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExportJson}
              disabled={!report}
              className="h-10 rounded-xl border border-stroke bg-panel/70 px-4 text-xs font-semibold text-slate-200 transition hover:border-blueGlow hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Export Current Report (JSON)
            </button>
            <button
              type="button"
              onClick={clearReportCache}
              disabled={!report}
              className="h-10 rounded-xl border border-stroke bg-panel/70 px-4 text-xs font-semibold text-slate-200 transition hover:border-amber-400 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Clear Cached Report
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="h-10 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20"
            >
              {isAuthenticated ? "Log Out" : "Reset Preview Session"}
            </button>
          </div>
        </div>
      </section>
    </AppShell>
  );
}

export default Settings;
