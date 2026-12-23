import { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { useCredit } from "../../context/CreditContext";

export interface NavItem {
  label: string;
  path: string;
  icon: ReactNode;
}

export const navItems: NavItem[] = [
  {
    label: "Dashboard",
    path: "/dashboard",
    icon: (
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <rect x="3" y="3" width="8" height="8" rx="2" />
        <rect x="13" y="3" width="8" height="5" rx="2" />
        <rect x="13" y="10" width="8" height="11" rx="2" />
        <rect x="3" y="13" width="8" height="8" rx="2" />
      </svg>
    ),
  },
  {
    label: "Credit Report",
    path: "/credit-report",
    icon: (
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z" />
        <path d="M14 2v5h5M9 13h6M9 17h4" />
      </svg>
    ),
  },
  {
    label: "Score Simulator",
    path: "/score-simulator",
    icon: (
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <path d="M4 17l6-6 4 4 6-8" />
        <path d="M16 7h4v4" />
      </svg>
    ),
  },
  {
    label: "Alerts",
    path: "/alerts",
    icon: (
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
    ),
  },
  {
    label: "Settings",
    path: "/settings",
    icon: (
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    ),
  },
];

function Sidebar() {
  const { report, unresolvedPriorityCount } = useCredit();

  return (
    <aside className="glass sticky top-6 hidden w-64 shrink-0 self-start rounded-2xl p-5 lg:flex lg:flex-col lg:justify-between">
      <div>
        <Link to="/" className="mb-8 flex items-center gap-3 px-1">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blueGlow/15 text-sm font-extrabold text-blueGlow ring-1 ring-blueGlow/30">
            CW
          </span>
          <div>
            <p className="text-lg font-bold leading-tight text-white">CreditWise</p>
            <p className="text-xs text-slate-400">Financial Health</p>
          </div>
        </Link>

        <nav className="space-y-1.5" aria-label="Main navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                [
                  "flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
                  isActive
                    ? "bg-blueGlow text-slate-950 font-semibold shadow-lg shadow-blueGlow/25"
                    : "text-slate-300 hover:bg-slate-800/60 hover:text-white",
                ].join(" ")
              }
            >
              <span className="flex items-center gap-2.5">
                {item.icon}
                <span>{item.label}</span>
              </span>

              {item.path === "/alerts" && unresolvedPriorityCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400/20 px-1.5 text-[11px] font-bold text-amber-300">
                  {unresolvedPriorityCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      {report && (
        <div className="mt-8 rounded-xl border border-stroke/80 bg-panel/70 p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Active Profile</p>
          <p className="mt-1 font-mono text-sm font-semibold text-white">{report.pan}</p>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
            <span>{report.bureau} Score</span>
            <span className="font-bold text-emerald-300">{report.score}</span>
          </div>
        </div>
      )}
    </aside>
  );
}

export default Sidebar;
