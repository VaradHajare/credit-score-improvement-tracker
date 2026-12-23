import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { fetchCreditReportWithSource } from "../services/bureauApi";
import {
  getSignupPanByEmail,
  getSignupProfileByEmail,
  getSignupProfileByPan,
  SignupProfile,
} from "../services/signupApi";
import { AlertPreferences, CreditAlert, CreditReport, MonthlySnapshot, ReportSource } from "../types/credit.types";
import { DEFAULT_ALERT_PREFERENCES, DEMO_PAN, deriveScoreBreakdown, generateCreditAlerts } from "../utils/scoreUtils";

const PREFS_STORAGE_KEY = "creditwise_alert_prefs";
const RESOLVED_ALERTS_KEY = "creditwise_resolved_alerts";
const SAVED_REAL_REPORT_KEY = "creditwise_saved_real_report";

interface SavedRealReportBundle {
  report: CreditReport;
  source: "uploaded" | "manual";
}

interface CreditContextValue {
  report: CreditReport | null;
  reportSource: ReportSource;
  pan: string;
  profile: SignupProfile | null;
  userEmail: string;
  isAuthenticated: boolean;
  loadingReport: boolean;
  reportError: string | null;
  alerts: CreditAlert[];
  resolvedAlertIds: string[];
  unresolvedPriorityCount: number;
  alertPrefs: AlertPreferences;
  loadReportByPan: (pan: string) => Promise<CreditReport>;
  loadDemoReport: () => Promise<CreditReport>;
  applyUploadedReport: (report: CreditReport, source?: "uploaded" | "manual") => void;
  upsertMonthlySnapshot: (snapshot: MonthlySnapshot) => void;
  removeMonthlySnapshot: (month: string) => void;
  refreshReport: () => Promise<void>;
  setProfileState: (profile: SignupProfile) => void;
  updateAlertPrefs: (next: Partial<AlertPreferences>) => void;
  toggleResolveAlert: (id: string) => void;
  clearReportCache: () => void;
  logout: () => Promise<void>;
}

const CreditContext = createContext<CreditContextValue | null>(null);

function readStoredPrefs(): AlertPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_ALERT_PREFERENCES;
    return { ...DEFAULT_ALERT_PREFERENCES, ...(JSON.parse(raw) as Partial<AlertPreferences>) };
  } catch {
    return DEFAULT_ALERT_PREFERENCES;
  }
}

function readResolvedAlerts(): string[] {
  try {
    const raw = localStorage.getItem(RESOLVED_ALERTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

function readSavedRealReport(): SavedRealReportBundle | null {
  try {
    const raw = localStorage.getItem(SAVED_REAL_REPORT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedRealReportBundle;
    if (parsed?.report && typeof parsed.report.score === "number" && parsed.report.riskFactors) {
      return parsed;
    }
    return null;
  } catch {
    localStorage.removeItem(SAVED_REAL_REPORT_KEY);
    return null;
  }
}

function readInitialReport(): { report: CreditReport | null; source: ReportSource; pan: string } {
  try {
    const raw = sessionStorage.getItem("creditReport");
    if (raw) {
      const parsed = JSON.parse(raw) as CreditReport;
      const savedSource = sessionStorage.getItem("creditReportSource");
      const source: ReportSource =
        savedSource === "bureau" || savedSource === "uploaded" || savedSource === "manual" || savedSource === "sample"
          ? savedSource
          : "bureau";
      if (parsed && typeof parsed.score === "number" && parsed.riskFactors) {
        return {
          report: parsed,
          source,
          pan: sessionStorage.getItem("creditPan") ?? parsed.pan ?? "",
        };
      }
    }
  } catch {
    sessionStorage.removeItem("creditReport");
  }

  const savedReal = readSavedRealReport();
  if (savedReal) {
    return {
      report: savedReal.report,
      source: savedReal.source,
      pan: savedReal.report.pan ?? "",
    };
  }

  return {
    report: null,
    source: "bureau",
    pan: sessionStorage.getItem("creditPan") ?? "",
  };
}

function readCachedProfile(): SignupProfile | null {
  try {
    const raw = sessionStorage.getItem("signupProfile");
    if (!raw) return null;
    return JSON.parse(raw) as SignupProfile;
  } catch {
    sessionStorage.removeItem("signupProfile");
    return null;
  }
}

function mergeSnapshots(existing: MonthlySnapshot[] | undefined, incoming: MonthlySnapshot[] | undefined): MonthlySnapshot[] {
  const byMonth = new Map<string, MonthlySnapshot>();
  for (const snap of existing ?? []) {
    byMonth.set(snap.month, snap);
  }
  for (const snap of incoming ?? []) {
    byMonth.set(snap.month, snap);
  }
  return Array.from(byMonth.values()).sort((a, b) => a.month.localeCompare(b.month));
}

export function CreditProvider({ children }: { children: ReactNode }) {
  const initial = useMemo(() => readInitialReport(), []);
  const [report, setReport] = useState<CreditReport | null>(initial.report);
  const [reportSource, setReportSource] = useState<ReportSource>(initial.source);
  const [pan, setPan] = useState<string>(initial.pan);
  const [profile, setProfile] = useState<SignupProfile | null>(() => readCachedProfile());
  const [userEmail, setUserEmail] = useState<string>(() => readCachedProfile()?.email ?? "");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [alertPrefs, setAlertPrefs] = useState<AlertPreferences>(() => readStoredPrefs());
  const [resolvedAlertIds, setResolvedAlertIds] = useState<string[]>(() => readResolvedAlerts());

  const persistReport = useCallback((nextReport: CreditReport, source: ReportSource, linkedPan: string) => {
    setReport(nextReport);
    setReportSource(source);
    setPan(linkedPan);
    sessionStorage.setItem("creditReport", JSON.stringify(nextReport));
    sessionStorage.setItem("creditReportSource", source);
    sessionStorage.setItem("creditPan", linkedPan);

    if (source === "uploaded" || source === "manual") {
      const bundle: SavedRealReportBundle = { report: nextReport, source };
      localStorage.setItem(SAVED_REAL_REPORT_KEY, JSON.stringify(bundle));
    }
  }, []);

  const setProfileState = useCallback((nextProfile: SignupProfile) => {
    setProfile(nextProfile);
    if (nextProfile.email) setUserEmail(nextProfile.email);
    sessionStorage.setItem("signupProfile", JSON.stringify(nextProfile));
  }, []);

  const loadReportByPan = useCallback(
    async (rawPan: string): Promise<CreditReport> => {
      const normalizedPan = rawPan.trim().toUpperCase();
      setLoadingReport(true);
      setReportError(null);

      try {
        // Prefer an existing saved real report for this exact PAN if available.
        const savedReal = readSavedRealReport();
        if (savedReal && savedReal.report.pan.toUpperCase() === normalizedPan) {
          persistReport(savedReal.report, savedReal.source, normalizedPan);
          return savedReal.report;
        }

        const result = await fetchCreditReportWithSource(normalizedPan);
        persistReport(result.report, result.source, normalizedPan);
        return result.report;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unable to load credit report.";
        setReportError(message);
        throw err;
      } finally {
        setLoadingReport(false);
      }
    },
    [persistReport]
  );

  const loadDemoReport = useCallback(async (): Promise<CreditReport> => {
    setLoadingReport(true);
    setReportError(null);
    try {
      const result = await fetchCreditReportWithSource(DEMO_PAN);
      persistReport(result.report, result.source, DEMO_PAN);
      return result.report;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to load sample report.";
      setReportError(message);
      throw err;
    } finally {
      setLoadingReport(false);
    }
  }, [persistReport]);

  const applyUploadedReport = useCallback(
    (incoming: CreditReport, source: "uploaded" | "manual" = "uploaded") => {
      setReportError(null);
      const savedReal = readSavedRealReport();
      const samePanHistory =
        savedReal && savedReal.report.pan.toUpperCase() === incoming.pan.toUpperCase()
          ? savedReal.report.monthlySnapshots
          : undefined;

      const breakdown = deriveScoreBreakdown(incoming);
      const currentMonth = (incoming.reportGeneratedAt || new Date().toISOString()).slice(0, 7);
      const baseSnapshots =
        incoming.monthlySnapshots && incoming.monthlySnapshots.length > 0
          ? incoming.monthlySnapshots
          : [
              {
                month: currentMonth,
                score: incoming.score,
                weightedCompositePercent: breakdown.weightedCompositePercent,
                creditUtilizationPercent: incoming.riskFactors.creditExposure.creditUtilizationPercent,
              },
            ];

      const mergedReport: CreditReport = {
        ...incoming,
        scoreBreakdown: breakdown,
        monthlySnapshots: mergeSnapshots(samePanHistory, baseSnapshots),
      };

      persistReport(mergedReport, source, mergedReport.pan || pan || "UPLOADED01");
    },
    [pan, persistReport]
  );

  const upsertMonthlySnapshot = useCallback(
    (snapshot: MonthlySnapshot) => {
      if (!report) return;
      const updatedSnapshots = mergeSnapshots(report.monthlySnapshots, [snapshot]);
      const latest = updatedSnapshots[updatedSnapshots.length - 1];
      const nextReport: CreditReport = {
        ...report,
        monthlySnapshots: updatedSnapshots,
        score: latest ? latest.score : report.score,
      };
      const nextSource: ReportSource = reportSource === "uploaded" || reportSource === "manual" ? reportSource : "manual";
      persistReport(nextReport, nextSource, nextReport.pan);
    },
    [persistReport, report, reportSource]
  );

  const removeMonthlySnapshot = useCallback(
    (month: string) => {
      if (!report || !report.monthlySnapshots) return;
      const filtered = report.monthlySnapshots.filter((item) => item.month !== month);
      const nextReport: CreditReport = {
        ...report,
        monthlySnapshots: filtered,
      };
      const nextSource: ReportSource = reportSource === "uploaded" || reportSource === "manual" ? reportSource : "manual";
      persistReport(nextReport, nextSource, nextReport.pan);
    },
    [persistReport, report, reportSource]
  );

  const refreshReport = useCallback(async () => {
    if (report && (reportSource === "uploaded" || reportSource === "manual")) {
      persistReport({ ...report, reportGeneratedAt: new Date().toISOString() }, reportSource, report.pan);
      return;
    }
    const targetPan = (pan || profile?.pan || report?.pan || DEMO_PAN).trim().toUpperCase();
    await loadReportByPan(targetPan);
  }, [loadReportByPan, pan, persistReport, profile?.pan, report, reportSource]);

  const updateAlertPrefs = useCallback((next: Partial<AlertPreferences>) => {
    setAlertPrefs((prev) => {
      const updated = { ...prev, ...next };
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const toggleResolveAlert = useCallback((id: string) => {
    setResolvedAlertIds((prev) => {
      const updated = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      localStorage.setItem(RESOLVED_ALERTS_KEY, JSON.stringify(updated));
      return updated;
    });
  }, []);

  const clearReportCache = useCallback(() => {
    setReport(null);
    setPan("");
    setReportError(null);
    sessionStorage.removeItem("creditReport");
    sessionStorage.removeItem("creditReportSource");
    sessionStorage.removeItem("creditPan");
    localStorage.removeItem(SAVED_REAL_REPORT_KEY);
  }, []);

  const logout = useCallback(async () => {
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Clear local session state even if network signOut fails.
      }
    }

    setIsAuthenticated(false);
    setReport(null);
    setPan("");
    setProfile(null);
    setUserEmail("");
    setReportError(null);
    sessionStorage.removeItem("creditReport");
    sessionStorage.removeItem("creditReportSource");
    sessionStorage.removeItem("creditPan");
    sessionStorage.removeItem("signupProfile");
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    let cancelled = false;

    const hydrateForEmail = async (email: string) => {
      if (!email) return;

      let loadedProfile: SignupProfile | null = null;
      try {
        loadedProfile = await getSignupProfileByEmail(email);
        if (!cancelled && loadedProfile) {
          setProfileState(loadedProfile);
        }
      } catch {
        // Keep cached or partial profile state.
      }

      if (cancelled || sessionStorage.getItem("creditReport") || readSavedRealReport()) return;

      let linkedPan = loadedProfile?.pan ?? sessionStorage.getItem("creditPan") ?? "";
      if (!linkedPan) {
        try {
          linkedPan = (await getSignupPanByEmail(email)) ?? "";
        } catch {
          linkedPan = "";
        }
      }

      if (linkedPan.trim().length === 10 && !cancelled) {
        try {
          await loadReportByPan(linkedPan);
        } catch {
          // Error is already captured in context state.
        }
      }
    };

    const hydrateProfileByPan = async (cachedPan: string) => {
      if (!cachedPan) return;
      try {
        const data = await getSignupProfileByPan(cachedPan);
        if (!cancelled && data) {
          setProfileState(data);
        }
      } catch {
        // Ignore if table/RPC is unreachable.
      }
    };

    const syncSession = async () => {
      try {
        const {
          data: { session },
        } = await client.auth.getSession();

        if (cancelled) return;
        const email = session?.user?.email ?? "";
        setIsAuthenticated(Boolean(session));
        if (email) {
          setUserEmail(email);
          await hydrateForEmail(email);
        } else {
          const cachedPan = sessionStorage.getItem("creditPan") ?? "";
          if (cachedPan && !sessionStorage.getItem("signupProfile")) {
            await hydrateProfileByPan(cachedPan);
          }
        }
      } catch {
        // Allow local/offline usage when auth service cannot be reached.
      }
    };

    void syncSession();

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      const email = session?.user?.email ?? "";
      setIsAuthenticated(Boolean(session));
      if (email) {
        setUserEmail(email);
        void hydrateForEmail(email);
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [loadReportByPan, setProfileState]);

  const alerts = useMemo(() => {
    if (!report) return [];
    return generateCreditAlerts(report, alertPrefs);
  }, [report, alertPrefs]);

  const unresolvedPriorityCount = useMemo(
    () => alerts.filter((alert) => alert.severity !== "positive" && !resolvedAlertIds.includes(alert.id)).length,
    [alerts, resolvedAlertIds]
  );

  const value = useMemo<CreditContextValue>(
    () => ({
      report,
      reportSource,
      pan,
      profile,
      userEmail,
      isAuthenticated,
      loadingReport,
      reportError,
      alerts,
      resolvedAlertIds,
      unresolvedPriorityCount,
      alertPrefs,
      loadReportByPan,
      loadDemoReport,
      applyUploadedReport,
      upsertMonthlySnapshot,
      removeMonthlySnapshot,
      refreshReport,
      setProfileState,
      updateAlertPrefs,
      toggleResolveAlert,
      clearReportCache,
      logout,
    }),
    [
      report,
      reportSource,
      pan,
      profile,
      userEmail,
      isAuthenticated,
      loadingReport,
      reportError,
      alerts,
      resolvedAlertIds,
      unresolvedPriorityCount,
      alertPrefs,
      loadReportByPan,
      loadDemoReport,
      applyUploadedReport,
      upsertMonthlySnapshot,
      removeMonthlySnapshot,
      refreshReport,
      setProfileState,
      updateAlertPrefs,
      toggleResolveAlert,
      clearReportCache,
      logout,
    ]
  );

  return <CreditContext.Provider value={value}>{children}</CreditContext.Provider>;
}

export function useCredit() {
  const ctx = useContext(CreditContext);
  if (!ctx) {
    throw new Error("useCredit must be used inside CreditProvider");
  }
  return ctx;
}
