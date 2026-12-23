# Credit Score Improvement Tracker

<img width="926" height="866" alt="image" src="https://github.com/user-attachments/assets/cb2e675a-e93c-4581-bf14-c651e7d37078" />

Live app: https://varadhajare.github.io/credit-score-improvement-tracker/

## Features

- **Dashboard**: Credit score gauge, weighted score factor breakdown, key risk metrics, score explanation, personalized improvement plan, and 6-month score & utilization trend chart.
- **Credit Report**: In-browser PDF parser for official CIBIL, Experian, Equifax, and CRIF reports (with password-protected PDF support), manual report entry, monthly snapshot tracking, JSON export, and print layout.
- **Score Simulator**: Interactive what-if simulator for utilization, debt paydown, on-time streaks, hard inquiries, and credit history length.
- **Alerts**: Threshold-based risk alerts and positive milestones with severity filtering and resolved state tracking.
- **Settings & Auth**: Supabase email magic link / OTP login, PAN report lookup, and customizable alert thresholds.

## Setup

1. Install dependencies:

```bash
npm install
```

2. Configure environment variables in `.env`:

```env
VITE_BUREAU_BASE_URL=https://4d2ab22d-f915-495b-8055-e37c452d22cc.mock.pstmn.io
VITE_SUPABASE_URL=<your-supabase-url>
VITE_SUPABASE_PUBLISHABLE_KEY=<your-supabase-publishable-key>
```

3. Start development server:

```bash
npm run dev
```

4. Build production bundle:

```bash
npm run build
```

## API

- Base URL: `https://4d2ab22d-f915-495b-8055-e37c452d22cc.mock.pstmn.io`
- Endpoint: `GET /report/{pan}` (sample PAN: `ABCDE1234F`)
