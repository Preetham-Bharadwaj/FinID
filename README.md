# FinID

One ID that shows what a worker earns and how they work, for people without a salary slip: delivery partners, drivers, tailors, daily workers and small shop owners. A lender sees it only when the worker says yes.

> **This is a prototype.** The FinID score is not a CIBIL or credit bureau score. The repayment estimate is trained on made-up data. Nothing here offers or approves a loan.

| Worker | Lender |
| --- | --- |
| <img src="docs/screenshots/worker-home.png" width="260" alt="Worker home page with the FinID card, two big buttons and the score"> | <img src="docs/screenshots/lender-profile.png" width="560" alt="Lender view of a worker with score, risk level, repayment estimate and suggested loan"> |

## What it does

**Workers** get a FinID (like FIN-7K4P), a score from 300 to 900, a six-month income chart, tips and alerts. They add a work day with one tap, and can press **Listen** to hear the page read aloud.

**Lenders** look up a FinID, ask permission, then see income, risk level, a repayment estimate and a suggested loan amount.

## Run it on your computer

You need Node.js 22 or newer and a free [Supabase](https://supabase.com) project.

**1. Start the backend.** Follow [backend/README.md](backend/README.md). It takes about 10 minutes, mostly in Supabase.

**2. Start the website.** In a second terminal:

```bash
cd frontend
```

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173. If you added the demo accounts, log in as:

- Worker: `worker@finid-demo.example`
- Lender: `lender@finid-demo.example`

The password for both is the `DEMO_PASSWORD` in your `backend/.env`.

## Put it online

The backend can show the website too, so you need only one Node.js host.

1. Build command: `cd frontend && npm ci && npm run build && cd ../backend && npm ci`
2. Start command: `cd backend && npm start`
3. Set the values from `backend/.env.example` on the host. Use your real web address in `CORS_ORIGINS` and `PASSWORD_RESET_URL`, and set `TRUST_PROXY=1`. For `DATABASE_CA_FILE`, upload the Supabase certificate as a secret file and give its full path.
4. In Supabase, add the same `PASSWORD_RESET_URL` to **Authentication > URL Configuration**.

## Folders

| Folder | What is in it |
| --- | --- |
| `frontend/` | The website: React and Vite |
| `backend/` | The API: Node.js and Express, with the score rules |
| `supabase/migrations/` | Database tables |
| `ml/` | Trains the demo repayment estimate |
| `docs/design/` | Colours, fonts and Google Stitch prompts |

To run the tests, use `npm test` inside `frontend/` or `backend/`.
