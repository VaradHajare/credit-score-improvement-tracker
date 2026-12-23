import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCredit } from "../context/CreditContext";
import { supabase } from "../lib/supabase";
import { requestLoginOtp, verifyLoginOtp } from "../services/authApi";

function Login() {
  const navigate = useNavigate();
  const { loadDemoReport, loadReportByPan, setProfileState } = useCredit();
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const emailValue = email.trim().toLowerCase();
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue);
  const canSendOtp = isEmailValid && !sendingOtp;
  const canVerifyOtp = otpSent && otp.trim().length >= 6 && !verifyingOtp;

  useEffect(() => {
    document.title = "Log In | CreditWise";
    const client = supabase;
    if (!client) return;

    let mounted = true;

    const checkSession = async () => {
      try {
        const {
          data: { session },
        } = await client.auth.getSession();

        if (mounted && session) {
          navigate("/dashboard", { replace: true });
        }
      } catch {
        // Ignore transient session lookup errors on login page.
      }
    };

    void checkSession();

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      if (session) {
        navigate("/dashboard", { replace: true });
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [navigate]);

  async function handleSendOtp(event?: FormEvent) {
    event?.preventDefault();
    if (!canSendOtp) return;

    setError(null);
    setMessage(null);
    setSendingOtp(true);

    try {
      const result = await requestLoginOtp(emailValue);
      if (result.mode === "local") {
        setProfileState(result.profile);
        if (result.profile.pan) {
          await loadReportByPan(result.profile.pan);
        }
        navigate("/dashboard", { replace: true });
        return;
      }

      setOtpSent(true);
      setMessage("We've sent a login link and code to your email. Click the link or enter the code below.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to send login link.");
    } finally {
      setSendingOtp(false);
    }
  }

  async function handleVerifyOtp(event: FormEvent) {
    event.preventDefault();
    if (!canVerifyOtp) return;

    setError(null);
    setVerifyingOtp(true);

    try {
      await verifyLoginOtp(emailValue, otp);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to verify code.");
    } finally {
      setVerifyingOtp(false);
    }
  }

  async function handleDemoAccess() {
    setLoadingDemo(true);
    setError(null);
    try {
      await loadDemoReport();
      navigate("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to open demo dashboard.");
    } finally {
      setLoadingDemo(false);
    }
  }

  return (
    <div className="min-h-screen bg-fintech-gradient px-4 py-8 text-slate-100 md:px-8">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 text-white transition hover:opacity-90">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blueGlow/15 text-sm font-extrabold text-blueGlow ring-1 ring-blueGlow/30">
              CW
            </span>
            <span className="text-base font-bold tracking-tight">CreditWise</span>
          </Link>
          <Link to="/sign-up" className="text-sm font-medium text-slate-300 transition hover:text-white">
            Create account
          </Link>
        </div>

        <header className="glass rounded-3xl p-6 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-white">Welcome back</h1>
          <p className="mt-2 text-sm text-slate-400">
            Sign in with your registered email using a one-time link or verification code.
          </p>
        </header>

        <section className="glass rounded-3xl p-6 shadow-glass">
          <form onSubmit={handleSendOtp} className="space-y-4">
            <label className="flex flex-col gap-2 text-sm font-medium text-slate-300">
              Email address
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setOtpSent(false);
                  setOtp("");
                  setError(null);
                  setMessage(null);
                }}
                placeholder="you@example.com"
                className="h-11 rounded-xl border border-stroke bg-panel/70 px-4 text-sm text-white outline-none transition focus:border-blueGlow"
              />
            </label>

            <button
              id="send-login-link-btn"
              type="submit"
              disabled={!canSendOtp}
              className="h-11 w-full rounded-xl bg-blueGlow px-5 text-sm font-semibold text-slate-950 shadow-lg shadow-blueGlow/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {sendingOtp ? "Sending Login Link..." : otpSent ? "Resend Login Link" : "Send Login Link"}
            </button>
          </form>

          {otpSent && (
            <form onSubmit={handleVerifyOtp} className="mt-5 space-y-3 border-t border-stroke/70 pt-5">
              <label className="flex flex-col gap-2 text-sm font-medium text-slate-300">
                Or enter the 6-digit code from your email
                <input
                  id="login-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  value={otp}
                  onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))}
                  placeholder="123456"
                  className="h-11 rounded-xl border border-stroke bg-panel/70 px-4 text-sm tracking-widest text-white outline-none transition focus:border-blueGlow"
                />
              </label>

              <button
                id="verify-otp-btn"
                type="submit"
                disabled={!canVerifyOtp}
                className="h-11 w-full rounded-xl border border-blueGlow/50 bg-blueGlow/15 px-5 text-sm font-semibold text-emerald-200 transition hover:bg-blueGlow/25 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {verifyingOtp ? "Verifying..." : "Verify & Sign In"}
              </button>
            </form>
          )}

          {message && (
            <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
              {message}
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}

          <div className="mt-6 border-t border-stroke/70 pt-5">
            <button
              type="button"
              onClick={handleDemoAccess}
              disabled={loadingDemo}
              className="h-10 w-full rounded-xl border border-stroke bg-panel/70 px-4 text-sm font-medium text-slate-200 transition hover:border-blueGlow hover:text-white disabled:opacity-50"
            >
              {loadingDemo ? "Loading sample report..." : "Explore with sample credit report"}
            </button>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
            <Link to="/sign-up" className="text-emerald-300 transition hover:text-emerald-200">
              New user? Sign up
            </Link>
            <Link to="/" className="text-slate-400 transition hover:text-white">
              Back to home
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Login;
