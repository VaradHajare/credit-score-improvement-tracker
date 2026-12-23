import { StatusLevel } from "../../types/credit.types";
import { getStatusStyle } from "../../utils/scoreUtils";

interface MetricCardProps {
  label: string;
  value: string;
  status: StatusLevel;
}

function MetricCard({ label, value, status }: MetricCardProps) {
  return (
    <article className="metric-chip flex min-h-28 flex-col justify-between gap-3 rounded-xl p-4 shadow-glass">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <p className="text-xs font-medium leading-4 text-slate-400">{label}</p>
        <span
          className={[
            "inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-full border px-2 text-[11px] font-semibold",
            getStatusStyle(status),
          ].join(" ")}
        >
          {status}
        </span>
      </div>
      <p className="text-2xl font-bold leading-none tracking-tight text-white tabular-nums">{value}</p>
    </article>
  );
}

export default MetricCard;
