import { getScoreCategory, getScoreColor } from "../../utils/scoreUtils";

interface ScoreGaugeProps {
  score: number;
  min?: number;
  max?: number;
  title?: string;
  subtitle?: string;
}

const segments = [
  { from: 300, to: 579, color: "#ff4d4f" },
  { from: 580, to: 669, color: "#ff9f43" },
  { from: 670, to: 739, color: "#f5d442" },
  { from: 740, to: 799, color: "#7ed957" },
  { from: 800, to: 900, color: "#22c55e" },
];

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const angle = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(angle),
    y: cy + radius * Math.sin(angle),
  };
}

function describeArc(cx: number, cy: number, radius: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`;
}

function ScoreGauge({
  score,
  min = 300,
  max = 900,
  title = "Current Credit Score",
  subtitle,
}: ScoreGaugeProps) {
  const clamped = Math.max(min, Math.min(max, Math.round(score)));
  const ratio = (clamped - min) / (max - min);
  const angle = -90 + ratio * 180;
  const category = getScoreCategory(clamped);
  const scoreColor = getScoreColor(clamped);

  return (
    <div className="glass rounded-2xl p-5 shadow-glass">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white md:text-2xl">{title}</h2>
          <p className="text-sm text-slate-400">{subtitle ?? `Scale ${min} – ${max}`}</p>
        </div>
        <span
          className="rounded-full border px-3 py-1 text-xs font-semibold"
          style={{
            color: scoreColor,
            borderColor: `${scoreColor}55`,
            backgroundColor: `${scoreColor}18`,
          }}
        >
          {category}
        </span>
      </div>

      <div className="grid gap-6 md:grid-cols-[0.95fr_1.05fr] md:items-center">
        <ul className="space-y-2 text-sm">
          {segments.map((segment) => {
            const isActive = clamped >= segment.from && clamped <= segment.to;
            return (
              <li
                key={segment.from}
                className={[
                  "flex items-center justify-between rounded-lg px-2.5 py-1.5 transition",
                  isActive ? "bg-white/5 text-white font-semibold" : "text-slate-400",
                ].join(" ")}
              >
                <span className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: segment.color }} />
                  <span className="tabular-nums">
                    {segment.from}–{segment.to}
                  </span>
                </span>
                <span className={isActive ? "text-slate-200" : "text-slate-500"}>{getScoreCategory(segment.to)}</span>
              </li>
            );
          })}
        </ul>

        <div className="relative mx-auto w-full max-w-[290px] pb-2 pt-1">
          <svg viewBox="0 0 240 142" className="w-full overflow-visible" role="img" aria-label={`Credit score ${clamped} out of ${max}`}>
            {segments.map((segment) => {
              const start = ((segment.from - min) / (max - min)) * 180 - 90 + 1.5;
              const end = ((segment.to - min) / (max - min)) * 180 - 90 - 1.5;
              const isActive = clamped >= segment.from && clamped <= segment.to;
              return (
                <path
                  key={segment.from}
                  d={describeArc(120, 120, 86, start, end)}
                  stroke={segment.color}
                  strokeWidth={isActive ? "17" : "13"}
                  strokeOpacity={isActive ? 1 : 0.65}
                  fill="none"
                  strokeLinecap="round"
                />
              );
            })}

            <g
              style={{
                transformOrigin: "120px 120px",
                transform: `rotate(${angle}deg)`,
                transition: "transform 550ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            >
              <line x1="120" y1="120" x2="120" y2="38" stroke="#dbe7ff" strokeWidth="4.5" strokeLinecap="round" />
            </g>
            <circle cx="120" cy="120" r="8" fill="#dbe7ff" />
            <circle cx="120" cy="120" r="3.5" fill="#0f151e" />
          </svg>

          <div className="-mt-2 flex flex-col items-center text-center">
            <p className="text-5xl font-extrabold leading-none tracking-tight text-white tabular-nums">{clamped}</p>
            <p className="mt-1 text-base font-semibold" style={{ color: scoreColor }}>
              {category}
            </p>
            <p className="text-xs text-slate-400">out of {max}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ScoreGauge;
