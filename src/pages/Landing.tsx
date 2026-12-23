import { useEffect } from "react";
import { Link } from "react-router-dom";

const previewFactors = [
  { label: "Payment Behaviour", value: 78 },
  { label: "Credit Utilization", value: 76 },
  { label: "Hard Inquiries", value: 92 },
  { label: "Credit History", value: 72 },
];

function Landing() {
  useEffect(() => {
    document.title = "CreditWise | Credit Score Improvement Tracker";
  }, []);

  return (
    <div className="min-h-screen bg-fintech-gradient px-4 py-6 text-slate-100 md:px-8 md:py-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-12">
        <header className="flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blueGlow/15 text-sm font-extrabold text-blueGlow ring-1 ring-blueGlow/30">
              CW
            </span>
            <div>
              <p className="text-base font-bold leading-tight">CreditWise</p>
              <p className="text-[11px] text-slate-400">Financial Health</p>
            </div>
          </Link>

          <nav className="flex shrink-0 items-center gap-2 sm:gap-2.5" aria-label="Account actions">
            <Link
              to="/login"
              className="whitespace-nowrap rounded-xl border border-stroke bg-panel/70 px-3 py-2 text-xs font-semibold text-white transition hover:border-blueGlow sm:px-4 sm:text-sm"
            >
              Log in
            </Link>
            <Link
              to="/sign-up"
              className="whitespace-nowrap rounded-xl bg-blueGlow px-3 py-2 text-xs font-semibold text-slate-950 shadow-lg shadow-blueGlow/25 transition hover:brightness-110 sm:px-4 sm:text-sm"
            >
              Sign up free
            </Link>
          </nav>
        </header>

        <section className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
              CIBIL Score Tracking & Planning
            </p>
            <h1 className="mt-3 text-4xl font-extrabold leading-tight tracking-tight text-white md:text-5xl">
              Understand your credit score and improve it with clarity.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-400">
              Pull your bureau snapshot by PAN, see which factors hold your score back, simulate payoff scenarios
              before applying for credit, and track month-by-month progress.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/sign-up"
                className="inline-flex h-11 items-center rounded-xl bg-blueGlow px-6 text-sm font-semibold text-slate-950 shadow-lg shadow-blueGlow/25 transition hover:brightness-110"
              >
                Get your score
              </Link>
              <Link
                to="/dashboard?demo=1"
                className="inline-flex h-11 items-center rounded-xl border border-stroke bg-panel/70 px-6 text-sm font-semibold text-white transition hover:border-blueGlow"
              >
                Try live demo
              </Link>
            </div>

            <div className="mt-8 grid max-w-lg grid-cols-3 gap-4 border-t border-stroke/70 pt-6">
              <div>
                <p className="text-xl font-bold text-white">300–900</p>
                <p className="text-xs text-slate-400">Bureau score scale</p>
              </div>
              <div>
                <p className="text-xl font-bold text-white">5 Pillars</p>
                <p className="text-xs text-slate-400">Weighted breakdown</p>
              </div>
              <div>
                <p className="text-xl font-bold text-white">Real-time</p>
                <p className="text-xs text-slate-400">What-if simulator</p>
              </div>
            </div>
          </div>

          <div className="glass rounded-3xl p-6 shadow-glass">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-400">Sample Bureau Snapshot</p>
                <p className="mt-1 text-4xl font-extrabold text-white tabular-nums">769</p>
                <p className="text-sm font-semibold text-emerald-300">Very Good · +37 pts in 6M</p>
              </div>
              <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
                CIBIL
              </span>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl border border-stroke bg-panel/65 p-3">
                <p className="text-xs text-slate-400">Utilization</p>
                <p className="mt-0.5 text-lg font-bold text-amber-300">38%</p>
              </div>
              <div className="rounded-xl border border-stroke bg-panel/65 p-3">
                <p className="text-xs text-slate-400">Hard Inquiries</p>
                <p className="mt-0.5 text-lg font-bold text-emerald-300">1 in 6M</p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              {previewFactors.map((item) => (
                <div key={item.label} className="space-y-1">
                  <div className="flex justify-between text-xs text-slate-300">
                    <span>{item.label}</span>
                    <span className="font-semibold text-white tabular-nums">{item.value}/100</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full rounded-full bg-blueGlow" style={{ width: `${item.value}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {[
            {
              title: "Credit Report Breakdown",
              body: "Inspect your bureau metrics, weighted pillar scores, monthly snapshots, and import or export JSON reports.",
              to: "/dashboard?demo=1",
              cta: "Explore report",
            },
            {
              title: "Interactive Score Simulator",
              body: "Test paying down card balances, avoiding new inquiries, or building an on-time streak before taking action.",
              to: "/dashboard?demo=1",
              cta: "Run scenarios",
            },
            {
              title: "Actionable Risk Alerts",
              body: "Set your own utilization and inquiry thresholds so you catch score drags early and celebrate upward trends.",
              to: "/dashboard?demo=1",
              cta: "See alerts",
            },
          ].map((card) => (
            <article key={card.title} className="glass flex flex-col justify-between rounded-2xl p-5 shadow-glass">
              <div>
                <h2 className="text-lg font-bold text-white">{card.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{card.body}</p>
              </div>
              <Link
                to={card.to}
                className="mt-4 inline-flex items-center text-xs font-semibold text-emerald-300 transition hover:text-emerald-200"
              >
                {card.cta} →
              </Link>
            </article>
          ))}
        </section>

        <section className="glass rounded-3xl p-6 shadow-glass md:p-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-2xl font-bold text-white">Ready to build a stronger credit profile?</h2>
              <p className="mt-1.5 text-sm text-slate-400">
                Create an account with your PAN or try the interactive demo right away.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/dashboard?demo=1"
                className="inline-flex h-11 items-center rounded-xl border border-stroke bg-panel/70 px-5 text-sm font-semibold text-white transition hover:border-blueGlow"
              >
                Try demo
              </Link>
              <Link
                to="/sign-up"
                className="inline-flex h-11 items-center rounded-xl bg-blueGlow px-6 text-sm font-semibold text-slate-950 shadow-lg shadow-blueGlow/25 transition hover:brightness-110"
              >
                Sign up free
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Landing;
