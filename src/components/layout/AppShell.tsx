import { ReactNode, useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useCredit } from "../../context/CreditContext";
import Sidebar, { navItems } from "./Sidebar";

interface AppShellProps {
  children: ReactNode;
}

const routeTitles: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/credit-report": "Credit Report",
  "/score-simulator": "Score Simulator",
  "/alerts": "Alerts",
  "/settings": "Settings",
};

const toTitleCase = (value: string) =>
  value
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");

const deriveNameFromEmail = (email: string) => {
  const localPart = (email.split("@")[0] ?? "").toLowerCase();
  const sanitized = localPart.replace(/[0-9]+/g, " ").trim();
  const withSeparators = sanitized.replace(/[._-]+/g, " ").replace(/\s+/g, " ").trim();
  return withSeparators ? toTitleCase(withSeparators) : "Guest User";
};

const getInitials = (name: string) => {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return "CW";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
};

function AppShell({ children }: AppShellProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    profile,
    userEmail,
    pan,
    report,
    reportSource,
    loadingReport,
    unresolvedPriorityCount,
    refreshReport,
    logout,
  } = useCredit();

  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  const pageTitle = routeTitles[location.pathname] ?? "Overview";

  useEffect(() => {
    document.title = `${pageTitle} | CreditWise`;
  }, [pageTitle]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (profileMenuRef.current && !profileMenuRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setProfileOpen(false);
        setMobileSidebarOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const profileEmail = profile?.email || userEmail || "Not signed in";
  const fallbackName = profileEmail === "Not signed in" ? "Guest Preview" : deriveNameFromEmail(profileEmail);
  const firstName = toTitleCase((profile?.firstName ?? "").trim());
  const lastName = toTitleCase((profile?.lastName ?? "").trim());
  const displayName = [firstName, lastName].filter(Boolean).join(" ") || fallbackName;
  const profilePhone = profile?.phone || "Not provided";
  const profilePan = profile?.pan || pan || report?.pan || "Not linked";
  const avatarLabel = getInitials(displayName);

  const isRealReport = reportSource === "uploaded" || reportSource === "manual";
  const sourceBadgeLabel =
    reportSource === "uploaded"
      ? `${report?.bureau ?? "CIBIL"} PDF`
      : reportSource === "manual"
        ? "My Real Report"
        : reportSource === "bureau"
          ? `${report?.bureau ?? "CIBIL"} Sample`
          : "Sample Data";

  async function handleLogout() {
    setProfileOpen(false);
    await logout();
    navigate("/", { replace: true });
  }

  return (
    <div className="min-h-screen bg-fintech-gradient p-4 text-slate-100 md:p-6">
      <div className="mx-auto flex w-full max-w-7xl gap-5">
        <Sidebar />

        <div className="flex min-w-0 flex-1 flex-col gap-5">
          <header className="glass sticky top-4 z-30 rounded-2xl px-4 py-3 md:top-6 md:px-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-stroke bg-panel/70 text-white transition hover:border-blueGlow lg:hidden"
                  aria-label="Open menu"
                >
                  <span className="flex flex-col gap-1">
                    <span className="block h-0.5 w-4 bg-white" />
                    <span className="block h-0.5 w-4 bg-white" />
                    <span className="block h-0.5 w-4 bg-white" />
                  </span>
                </button>
                <div className="min-w-0">
                  <p className="truncate text-base font-bold text-white">{pageTitle}</p>
                  {report && (
                    <p className="hidden text-xs text-slate-400 sm:block">
                      PAN <span className="font-mono text-slate-300">{report.pan}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                {report && (
                  <>
                    <Link
                      to="/credit-report"
                      className={[
                        "hidden rounded-full border px-3 py-1 text-xs font-semibold transition sm:inline-flex",
                        isRealReport
                          ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                          : "border-amber-400/35 bg-amber-500/10 text-amber-200 hover:border-amber-400/60",
                      ].join(" ")}
                      title={
                        isRealReport
                          ? "Using your real credit report data"
                          : "Click to import your real CIBIL/Experian PDF or enter your real figures"
                      }
                    >
                      {sourceBadgeLabel}
                    </Link>
                    <button
                      type="button"
                      onClick={() => void refreshReport()}
                      disabled={loadingReport}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-stroke bg-panel/70 px-3 text-xs font-semibold text-slate-200 transition hover:border-blueGlow hover:text-white disabled:opacity-50"
                      title="Refresh credit report"
                    >
                      <svg
                        className={`h-3.5 w-3.5 ${loadingReport ? "animate-spin" : ""}`}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                        <path d="M21 3v6h-6" />
                      </svg>
                      <span className="hidden sm:inline">{loadingReport ? "Refreshing" : "Refresh"}</span>
                    </button>
                  </>
                )}

                <div className="relative" ref={profileMenuRef}>
                  <button
                    type="button"
                    onClick={() => setProfileOpen((prev) => !prev)}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-stroke bg-panel/80 text-xs font-bold text-white transition hover:border-blueGlow"
                    aria-label="Open profile menu"
                    aria-expanded={profileOpen}
                  >
                    {avatarLabel}
                  </button>

                  {profileOpen && (
                    <div className="absolute right-0 z-40 mt-2 w-72 rounded-2xl border border-stroke bg-[#10161f] p-4 shadow-2xl">
                      <p className="text-base font-semibold text-white">{displayName}</p>
                      <div className="mt-3 space-y-1.5 text-sm text-slate-300">
                        <p className="truncate">
                          <span className="text-slate-400">Email:</span> {profileEmail}
                        </p>
                        <p>
                          <span className="text-slate-400">Phone:</span> {profilePhone}
                        </p>
                        <p>
                          <span className="text-slate-400">PAN:</span>{" "}
                          <span className="font-mono">{profilePan}</span>
                        </p>
                      </div>

                      <div className="mt-4 flex flex-col gap-2 border-t border-stroke/70 pt-3">
                        <Link
                          to="/settings"
                          onClick={() => setProfileOpen(false)}
                          className="flex h-9 items-center justify-center rounded-xl border border-stroke bg-panel/70 text-sm font-medium text-slate-200 transition hover:border-blueGlow hover:text-white"
                        >
                          Manage Settings
                        </Link>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="h-9 w-full rounded-xl border border-rose-500/40 bg-rose-500/10 text-sm font-semibold text-rose-200 transition hover:bg-rose-500/20"
                        >
                          {profileEmail === "Not signed in" ? "Exit Preview" : "Log out"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </header>

          <main className="min-w-0 flex-1 space-y-5">{children}</main>
        </div>
      </div>

      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close mobile menu backdrop"
            onClick={() => setMobileSidebarOpen(false)}
            className="absolute inset-0 bg-black/65 backdrop-blur-xs"
          />
          <aside className="glass absolute inset-y-0 left-0 flex w-72 flex-col justify-between rounded-r-2xl p-6 shadow-2xl">
            <div>
              <div className="mb-6 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blueGlow/15 text-xs font-extrabold text-blueGlow ring-1 ring-blueGlow/30">
                    CW
                  </span>
                  <div>
                    <p className="text-lg font-bold leading-tight text-white">CreditWise</p>
                    <p className="text-xs text-slate-400">Financial Health</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(false)}
                  className="h-8 rounded-lg border border-stroke px-2.5 text-xs font-medium text-slate-200 transition hover:border-blueGlow"
                >
                  Close
                </button>
              </div>

              <nav className="space-y-1.5" aria-label="Mobile navigation">
                {navItems.map((item) => (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={() => setMobileSidebarOpen(false)}
                    className={({ isActive }) =>
                      [
                        "flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition",
                        isActive
                          ? "bg-blueGlow text-slate-950 font-semibold shadow-lg shadow-blueGlow/25"
                          : "text-slate-300 hover:bg-slate-800/60",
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
              <div className="rounded-xl border border-stroke/80 bg-panel/70 p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-slate-400">Active Profile</p>
                <p className="mt-1 font-mono text-sm font-semibold text-white">{report.pan}</p>
                <div className="mt-1.5 flex items-center justify-between text-xs text-slate-400">
                  <span>{report.bureau} Score</span>
                  <span className="font-bold text-emerald-300">{report.score}</span>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

export default AppShell;
