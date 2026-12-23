import { useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { HistoryPoint } from "../../types/credit.types";

interface ScoreHistoryChartProps {
  data: HistoryPoint[];
  isBureauHistory?: boolean;
}

function ScoreHistoryChart({ data, isBureauHistory = false }: ScoreHistoryChartProps) {
  const hasUtilization = data.some((point) => typeof point.utilization === "number");
  const [metricView, setMetricView] = useState<"score" | "utilization">("score");

  const firstScore = data[0]?.score ?? 0;
  const lastScore = data[data.length - 1]?.score ?? 0;
  const scoreDelta = lastScore - firstScore;

  return (
    <div className="glass rounded-2xl p-5 shadow-glass">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="text-xl font-bold text-white">
              {metricView === "score" ? "Score History" : "Utilization Trend"}
            </h3>
            {data.length >= 2 && metricView === "score" && (
              <span
                className={[
                  "rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums",
                  scoreDelta >= 0
                    ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-300"
                    : "border-rose-400/35 bg-rose-500/15 text-rose-300",
                ].join(" ")}
              >
                {scoreDelta >= 0 ? `+${scoreDelta}` : scoreDelta} pts
              </span>
            )}
          </div>
          <p className="text-sm text-slate-400">
            {isBureauHistory
              ? `Monthly snapshots across the last ${data.length} cycles`
              : `Estimated trajectory over the last ${data.length} months`}
          </p>
        </div>

        {hasUtilization && (
          <div className="inline-flex rounded-xl border border-stroke bg-panel/70 p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setMetricView("score")}
              className={[
                "rounded-lg px-3 py-1.5 transition",
                metricView === "score" ? "bg-blueGlow text-slate-950 font-semibold" : "text-slate-300 hover:text-white",
              ].join(" ")}
            >
              Score
            </button>
            <button
              type="button"
              onClick={() => setMetricView("utilization")}
              className={[
                "rounded-lg px-3 py-1.5 transition",
                metricView === "utilization"
                  ? "bg-blueGlow text-slate-950 font-semibold"
                  : "text-slate-300 hover:text-white",
              ].join(" ")}
            >
              Utilization %
            </button>
          </div>
        )}
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer>
          <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3fbf9a" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#3fbf9a" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="utilFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.28} />
                <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(120,150,210,0.12)" vertical={false} />
            <XAxis dataKey="month" stroke="#8ea5c4" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
            <YAxis
              domain={metricView === "score" ? [300, 900] : [0, 100]}
              stroke="#8ea5c4"
              tickLine={false}
              axisLine={false}
              width={44}
              tick={{ fontSize: 12 }}
              tickFormatter={(val) => (metricView === "utilization" ? `${val}%` : `${val}`)}
            />
            <Tooltip
              labelFormatter={(label) => `Month: ${label}`}
              formatter={(value: number) =>
                metricView === "utilization" ? [`${value}%`, "Credit Utilization"] : [value, "Credit Score"]
              }
              contentStyle={{
                background: "rgba(13, 19, 28, 0.96)",
                border: "1px solid rgba(96, 128, 120, 0.35)",
                borderRadius: "10px",
                color: "#e2e8f0",
              }}
            />
            <Area
              type="monotone"
              dataKey={metricView}
              stroke="none"
              fill={metricView === "score" ? "url(#scoreFill)" : "url(#utilFill)"}
            />
            <Line
              type="monotone"
              dataKey={metricView}
              stroke={metricView === "score" ? "#3fbf9a" : "#f59e0b"}
              strokeWidth={3}
              dot={{ r: 4, fill: metricView === "score" ? "#3fbf9a" : "#f59e0b" }}
              activeDot={{ r: 6, fill: metricView === "score" ? "#57d6b2" : "#fbbf24" }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default ScoreHistoryChart;
