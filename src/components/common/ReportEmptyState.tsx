import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { useCredit } from "../../context/CreditContext";
import { DEMO_PAN } from "../../utils/scoreUtils";

interface ReportEmptyStateProps {
  title?: string;
  description?: string;
}

function ReportEmptyState({
  title = "No credit report loaded yet",
  description = "Upload your real CIBIL/Experian PDF report (parsed privately in your browser), enter your numbers manually, or try a sample profile.",
}: ReportEmptyStateProps) {
  const { loadReportByPan, loadDemoReport, loadingReport } = useCredit();
  const [panInput, setPanInput] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const isPanValid = /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panInput.trim().toUpperCase());

  async function handlePanSubmit(event: FormEvent) {
    event.preventDefault();
    if (!isPanValid) {
      setLocalError("Enter a valid 10-character PAN (for example, ABCDE1234F).");
      return;
    }

    setLocalError(null);
    try {
      await loadReportByPan(panInput);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Unable to load report.");
    }
  }

  async function handleDemoClick() {
    setLocalError(null);
    try {
      await loadDemoReport();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Unable to load sample report.");
    }
  }

  return (
    <div className="glass rounded-2xl p-6 shadow-glass md:p-8">
      <div className="mx-auto max-w-xl text-center">
        <h2 className="text-2xl font-bold text-white">{title}</h2>
        <p className="mt-2 text-sm text-slate-400">{description}</p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/credit-report"
            className="inline-flex h-11 items-center rounded-xl bg-blueGlow px-5 text-sm font-semibold text-slate-950 shadow-lg shadow-blueGlow/25 transition hover:brightness-110"
          >
            Upload Real PDF / Enter My Data
          </Link>
          <button
            type="button"
            onClick={handleDemoClick}
            disabled={loadingReport}
            className="h-11 rounded-xl border border-stroke bg-panel/70 px-4 text-sm font-medium text-slate-200 transition hover:border-blueGlow hover:text-white disabled:opacity-60"
          >
            Load Sample ({DEMO_PAN})
          </button>
        </div>

        <form onSubmit={handlePanSubmit} className="mt-5 flex flex-col gap-3 border-t border-stroke/70 pt-5 sm:flex-row">
          <input
            type="text"
            value={panInput}
            onChange={(event) => {
              setPanInput(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10));
              setLocalError(null);
            }}
            maxLength={10}
            placeholder={`Or look up by PAN (e.g. ${DEMO_PAN})`}
            aria-label="PAN number"
            className="h-10 flex-1 rounded-xl border border-stroke bg-panel/80 px-4 text-sm uppercase tracking-wider text-white outline-none transition focus:border-blueGlow"
          />
          <button
            type="submit"
            disabled={loadingReport}
            className="h-10 rounded-xl border border-stroke bg-panel/70 px-4 text-xs font-semibold text-slate-200 transition hover:border-blueGlow hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loadingReport ? "Fetching..." : "Fetch by PAN"}
          </button>
        </form>

        {localError && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-200">
            {localError}
          </div>
        )}
      </div>
    </div>
  );
}

export default ReportEmptyState;
