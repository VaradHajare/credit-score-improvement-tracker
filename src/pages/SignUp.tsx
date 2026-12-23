import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCredit } from "../context/CreditContext";
import { sendSignupConfirmationMagicLink } from "../services/authApi";
import { saveSignup } from "../services/signupApi";

const initialForm = {
  email: "",
  firstName: "",
  lastName: "",
  pan: "",
  dob: "",
  pinCode: "",
  phone: "",
};

type FormField = keyof typeof initialForm;

function SignUp() {
  const navigate = useNavigate();
  const { loadReportByPan, setProfileState } = useCredit();
  const [form, setForm] = useState(initialForm);
  const [touched, setTouched] = useState<Partial<Record<FormField, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Sign Up | CreditWise";
  }, []);

  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim());
  const isPanValid = /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(form.pan.trim().toUpperCase());
  const isPinValid = /^\d{6}$/.test(form.pinCode.trim());
  const isPhoneValid = /^\d{10}$/.test(form.phone.trim());
  const isDobValid = form.dob.trim().length > 0;
  const isFirstNameValid = form.firstName.trim().length > 0;
  const isLastNameValid = form.lastName.trim().length > 0;

  const fieldErrors: Record<FormField, string | null> = {
    email: !isEmailValid ? "Enter a valid email address" : null,
    phone: !isPhoneValid ? "Phone number must be 10 digits" : null,
    firstName: !isFirstNameValid ? "First name is required" : null,
    lastName: !isLastNameValid ? "Last name is required" : null,
    pan: !isPanValid ? "Format: 5 letters, 4 digits, 1 letter (e.g. ABCDE1234F)" : null,
    dob: !isDobValid ? "Date of birth is required" : null,
    pinCode: !isPinValid ? "Pin code must be 6 digits" : null,
  };

  const canContinue = Object.values(fieldErrors).every((msg) => msg === null);

  const showFieldError = (field: FormField) => (submitted || touched[field]) && fieldErrors[field];

  const handleChange = (field: FormField) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
    setError(null);
  };

  const handleBlur = (field: FormField) => () => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!canContinue) return;

    setLoading(true);
    setError(null);

    try {
      const saveResult = await saveSignup(form);

      // Send login link when Supabase is reachable, without blocking dashboard access if rate-limited.
      if (saveResult.storage === "supabase") {
        try {
          await sendSignupConfirmationMagicLink(form.email);
        } catch {
          // User can request a fresh link later from the Login screen.
        }
      }

      const normalizedPan = form.pan.trim().toUpperCase();
      setProfileState({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim(),
        pan: normalizedPan,
      });

      await loadReportByPan(normalizedPan);
      navigate("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to complete sign up.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-fintech-gradient px-4 py-8 text-slate-100 md:px-8">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 text-white transition hover:opacity-90">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blueGlow/15 text-sm font-extrabold text-blueGlow ring-1 ring-blueGlow/30">
              CW
            </span>
            <span className="text-base font-bold tracking-tight">CreditWise</span>
          </Link>
          <Link to="/login" className="text-sm font-medium text-slate-300 transition hover:text-white">
            Already registered? Log in
          </Link>
        </div>

        <header className="glass rounded-3xl p-6 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-white">Create your profile</h1>
          <p className="mt-2 text-sm text-slate-400">
            Enter your details to register and fetch your bureau report by PAN.
          </p>
        </header>

        <form onSubmit={handleSubmit} noValidate className="glass w-full rounded-3xl p-6 shadow-glass">
          <h2 className="text-lg font-semibold text-white">Personal Details</h2>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm text-slate-300">
              Email
              <input
                id="signup-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={handleChange("email")}
                onBlur={handleBlur("email")}
                required
                className="h-11 rounded-xl border border-stroke bg-panel/70 px-4 text-sm text-white outline-none transition focus:border-blueGlow"
              />
              {showFieldError("email") && <span className="text-xs text-amber-300">{fieldErrors.email}</span>}
            </label>

            <label className="flex flex-col gap-1.5 text-sm text-slate-300">
              Phone number
              <input
                id="signup-phone"
                type="tel"
                placeholder="10-digit mobile number"
                value={form.phone}
                onChange={(event) => {
                  setForm((prev) => ({ ...prev, phone: event.target.value.replace(/\D/g, "").slice(0, 10) }));
                  setError(null);
                }}
                onBlur={handleBlur("phone")}
                maxLength={10}
                inputMode="numeric"
                required
                className="h-11 rounded-xl border border-stroke bg-panel/70 px-4 text-sm text-white outline-none transition focus:border-blueGlow"
              />
              {showFieldError("phone") && <span className="text-xs text-amber-300">{fieldErrors.phone}</span>}
            </label>

            <label className="flex flex-col gap-1.5 text-sm text-slate-300">
              First Name
              <input
                id="signup-first-name"
                type="text"
                autoComplete="given-name"
                placeholder="Aarav"
                value={form.firstName}
                onChange={handleChange("firstName")}
                onBlur={handleBlur("firstName")}
                required
                className="h-11 rounded-xl border border-stroke bg-panel/70 px-4 text-sm text-white outline-none transition focus:border-blueGlow"
              />
              {showFieldError("firstName") && <span className="text-xs text-amber-300">{fieldErrors.firstName}</span>}
            </label>

            <label className="flex flex-col gap-1.5 text-sm text-slate-300">
              Last Name
              <input
                id="signup-last-name"
                type="text"
                autoComplete="family-name"
                placeholder="Sharma"
                value={form.lastName}
                onChange={handleChange("lastName")}
                onBlur={handleBlur("lastName")}
                required
                className="h-11 rounded-xl border border-stroke bg-panel/70 px-4 text-sm text-white outline-none transition focus:border-blueGlow"
              />
              {showFieldError("lastName") && <span className="text-xs text-amber-300">{fieldErrors.lastName}</span>}
            </label>

            <label className="flex flex-col gap-1.5 text-sm text-slate-300">
              PAN
              <input
                id="signup-pan"
                type="text"
                placeholder="ABCDE1234F"
                value={form.pan}
                onChange={(event) => {
                  setForm((prev) => ({
                    ...prev,
                    pan: event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10),
                  }));
                  setError(null);
                }}
                onBlur={handleBlur("pan")}
                maxLength={10}
                required
                className="h-11 rounded-xl border border-stroke bg-panel/70 px-4 text-sm uppercase tracking-wider text-white outline-none transition focus:border-blueGlow"
              />
              {showFieldError("pan") && <span className="text-xs text-amber-300">{fieldErrors.pan}</span>}
            </label>

            <label className="flex flex-col gap-1.5 text-sm text-slate-300">
              Date of birth
              <input
                id="signup-dob"
                type="date"
                value={form.dob}
                onChange={handleChange("dob")}
                onBlur={handleBlur("dob")}
                required
                className="h-11 rounded-xl border border-stroke bg-panel/70 px-4 text-sm text-white outline-none transition focus:border-blueGlow"
              />
              {showFieldError("dob") && <span className="text-xs text-amber-300">{fieldErrors.dob}</span>}
            </label>

            <label className="flex flex-col gap-1.5 text-sm text-slate-300">
              Pin code
              <input
                id="signup-pincode"
                type="text"
                placeholder="400001"
                value={form.pinCode}
                onChange={(event) => {
                  setForm((prev) => ({ ...prev, pinCode: event.target.value.replace(/\D/g, "").slice(0, 6) }));
                  setError(null);
                }}
                onBlur={handleBlur("pinCode")}
                maxLength={6}
                inputMode="numeric"
                required
                className="h-11 rounded-xl border border-stroke bg-panel/70 px-4 text-sm text-white outline-none transition focus:border-blueGlow"
              />
              {showFieldError("pinCode") && <span className="text-xs text-amber-300">{fieldErrors.pinCode}</span>}
            </label>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <button
              id="signup-submit-btn"
              type="submit"
              disabled={loading}
              className="h-11 rounded-xl bg-blueGlow px-6 text-sm font-semibold text-slate-950 shadow-lg shadow-blueGlow/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Setting up your report..." : "Continue to Dashboard"}
            </button>

            <Link to="/" className="text-sm text-slate-400 transition hover:text-white">
              Back to home
            </Link>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

export default SignUp;
