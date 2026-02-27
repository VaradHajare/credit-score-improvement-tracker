import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { fetchCreditReport } from "../services/bureauApi";
import { saveSignup } from "../services/signupApi";
import { CreditReport } from "../types/credit.types";

const initialForm = {
  email: "",
  firstName: "",
  lastName: "",
  pan: "",
  dob: "",
  pinCode: "",
  phone: "",
};

function SignUp() {
  const navigate = useNavigate();
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canContinue =
    form.email.trim().length > 0 &&
    form.firstName.trim().length > 0 &&
    form.lastName.trim().length > 0 &&
    form.pan.trim().length === 10;

  const handleChange = (field: keyof typeof initialForm) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
  };

  async function handleContinue() {
    if (!canContinue) return;
    setLoading(true);
    setError(null);

    try {
      await saveSignup(form);
      const data: CreditReport = await fetchCreditReport(form.pan);
      sessionStorage.setItem("creditReport", JSON.stringify(data));
      sessionStorage.setItem("creditPan", form.pan.toUpperCase());
      navigate("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to fetch report.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-fintech-gradient px-4 py-8 text-slate-100 md:px-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8">
        <section className="space-y-5">
          <header className="glass rounded-3xl p-6 text-center">
            <p className="text-sm font-semibold text-blue-200">CreditWise</p>
            <h1 className="mt-3 text-3xl font-bold text-white">Sign Up</h1>
            <p className="mt-2 text-sm text-slate-400">Create your profile and pull the bureau report by PAN.</p>
          </header>

          <div className="flex justify-center">
            <div className="glass w-full max-w-3xl rounded-3xl p-6 shadow-glass">
              <h2 className="text-xl font-semibold text-white">Personal Details</h2>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <label className="flex flex-col gap-2 text-sm text-slate-300">
                  Email
                  <input
                    type="email"
                    value={form.email}
                    onChange={handleChange("email")}
                    className="h-11 rounded-xl border border-stroke bg-panel/70 px-4 text-sm text-white outline-none focus:border-blueGlow"
                  />
                </label>
                <label className="flex flex-col gap-2 text-sm text-slate-300">
                  Phone number
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={handleChange("phone")}
                    className="h-11 rounded-xl border border-stroke bg-panel/70 px-4 text-sm text-white outline-none focus:border-blueGlow"
                  />
                </label>
                <label className="flex flex-col gap-2 text-sm text-slate-300">
                  First Name
                  <input
                    type="text"
                    value={form.firstName}
                    onChange={handleChange("firstName")}
                    className="h-11 rounded-xl border border-stroke bg-panel/70 px-4 text-sm text-white outline-none focus:border-blueGlow"
                  />
                </label>
                <label className="flex flex-col gap-2 text-sm text-slate-300">
                  Last Name
                  <input
                    type="text"
                    value={form.lastName}
                    onChange={handleChange("lastName")}
                    className="h-11 rounded-xl border border-stroke bg-panel/70 px-4 text-sm text-white outline-none focus:border-blueGlow"
                  />
                </label>
                <label className="flex flex-col gap-2 text-sm text-slate-300">
                  PAN
                  <input
                    type="text"
                    value={form.pan}
                    onChange={(event) => setForm((prev) => ({ ...prev, pan: event.target.value.toUpperCase() }))}
                    maxLength={10}
                    className="h-11 rounded-xl border border-stroke bg-panel/70 px-4 text-sm text-white outline-none focus:border-blueGlow"
                  />
                </label>
                <label className="flex flex-col gap-2 text-sm text-slate-300">
                  Date of birth
                  <input
                    type="date"
                    value={form.dob}
                    onChange={handleChange("dob")}
                    className="h-11 rounded-xl border border-stroke bg-panel/70 px-4 text-sm text-white outline-none focus:border-blueGlow"
                  />
                </label>
                <label className="flex flex-col gap-2 text-sm text-slate-300">
                  Pin code
                  <input
                    type="text"
                    value={form.pinCode}
                    onChange={handleChange("pinCode")}
                    maxLength={6}
                    className="h-11 rounded-xl border border-stroke bg-panel/70 px-4 text-sm text-white outline-none focus:border-blueGlow"
                  />
                </label>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleContinue}
                  disabled={loading || !canContinue}
                  className="h-11 rounded-xl bg-blueGlow px-6 text-sm font-semibold text-white shadow-lg shadow-blueGlow/40 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? "Processing..." : "Continue to Dashboard"}
                </button>
              </div>

              {error && (
                <div className="mt-4 rounded-xl border border-rose-500/50 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                  {error}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default SignUp;
