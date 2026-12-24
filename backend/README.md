# FinID backend

Node.js + Express API, with Supabase for login and the database.

The FinID score is a prototype. It is not a credit bureau or CIBIL score, and nothing here approves a loan. No real UPI, bank or platform data is connected: records are either demo data (`simulated`) or typed in by the worker (`user_entered`).

## Set up (about 10 minutes)

You need Node.js 22 or newer and a free [Supabase](https://supabase.com) project.

1. **Create the tables.** In Supabase open **SQL Editor**, paste all of `supabase/migrations/20261224000000_init.sql`, and run it once.
2. **Turn off public sign-ups.** In **Authentication > Sign In / Providers**, switch off "Allow new users to sign up". The API creates accounts itself.
3. **Add your settings.** Copy `.env.example` to `.env` and fill it in. Each line says where to find the value.
4. **Allow the reset link.** In **Authentication > URL Configuration**, add your `PASSWORD_RESET_URL` to the redirect list.
5. **Install and start:**

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:4000/api/health. It should say `{"status":"ok"}`.

6. **Optional: add demo accounts** (one worker with six months of records, one lender):

```bash
npm run seed:demo
```

Next, start the React app: see [the main README](../README.md).

Never commit `.env`, and never put `SUPABASE_SERVICE_ROLE_KEY` or `DATABASE_URL` in the React app.

## Score, risk and loan rules

All weights and limits are in `config/rules.json`. The owner approved the `demo-1` numbers below on 24 Dec 2026 for the prototype. They are demo rules, not tested against real repayments. Setting `approved` to `false` in the `score`, `risk` or `loan` section switches that part off. If you change any number, also change `version`; score history is kept per version.

**Score** (300 to 900). Each factor runs from 0 points at "worst" to full points at "best".

| Factor | Weight | Worst | Best |
| --- | --- | --- | --- |
| Steady income (how much months vary) | 30 | 25% or more | 0% |
| Bills paid on time (last 12) | 25 | 70% or less | 100% |
| Work days a month | 20 | 0 | 26 |
| Customer rating | 15 | 4.0 or less | 5.0 |
| Work history | 10 | 0 | 5 years |

It needs 3 finished months of income and at least 3 factors. A factor with no data is left out, so missing data never lowers a score. Labels: 750 Strong, 650 Good, 500 Fair, below that Building.

**Risk level:** Low is 700+ with at most 1 missed bill. Medium is 550+ with at most 3. Everything else is High.

**Loan suggestion,** always marked illustrative, over 12 months: Low is 1.25 × average monthly income at 14% a year, Medium is 0.75 × at 18%, High gets none.

**Already on, because they only describe records:** income is "Consistent" when months vary by 15% or less, and "Improving" when recent months are 10% higher. A low activity alert appears when the last week has less than half the usual work days.

**Repayment estimate.** A separate logistic regression, trained by `ml/train.py` and saved in `config/repayment-model.json`. We have no real repayment data, so it is trained on **made-up borrowers**, and the API says so in every result. Its test results (ROC AUC 0.70, on made-up data) say nothing about real people. It needs all five inputs: income, bills, work days, rating and work history. If one is missing, or the model file is, the estimate is `unavailable`. It never uses the score, and the score never uses it.

To train it again (needs Python 3.11 or newer):

```bash
pip install -r ml/requirements.txt
```

```bash
python ml/train.py
```

## API

Send `Authorization: Bearer <accessToken>` on everything except the public `/api/auth` addresses. Errors always look like this (`fields` only for form mistakes):

```json
{ "error": { "code": "INVALID_INPUT", "message": "Please check the highlighted fields.", "fields": { "email": "Enter a valid email address." } } }
```

Anything that can be missing has a `status`: `available`, `unavailable` (with a `reason`) or `not_shared`. An amount of `null` means no record, not zero.

### Login

| Request | Body | Notes |
| --- | --- | --- |
| `POST /api/auth/register/worker` | `email, password, fullName, city, workType, workStartedOn?` | Creates the FinID. Returns `user` and `session` |
| `POST /api/auth/register/lender` | `email, password, fullName, organisationName` | Returns `user` and `session` |
| `POST /api/auth/login` | `email, password, role` | `WRONG_ROLE` if it is the other kind of account |
| `POST /api/auth/refresh` | `refreshToken` | New `session` |
| `POST /api/auth/logout` | | |
| `POST /api/auth/forgot-password` | `email` | Same answer for every email |
| `POST /api/auth/reset-password` | `newPassword` | Use the token from the email link |
| `POST /api/auth/change-password` | `currentPassword, newPassword` | Ends every other login. Returns a new `session` |
| `GET /api/me` | | Who is logged in, and their role |

### Worker

| Request | Used for |
| --- | --- |
| `GET /api/worker/dashboard` | Home: FinID, score, six months of income, consistency, tips, newest alerts |
| `GET`, `PATCH /api/worker/profile` | My FinID, edit details |
| `GET /api/worker/income?months=3\|6` | Income page |
| `POST /api/worker/income` | Add income: `amount, receivedOn, source` |
| `DELETE /api/worker/income/:id` | Remove an entry the worker typed in |
| `POST /api/worker/work-days` | Add a work day: `workDate, category` |
| `GET /api/worker/insights` | Score history, what helps, what needs attention |
| `GET /api/worker/alerts?unread=true` | Alerts |
| `POST /api/worker/alerts/:id/read`, `POST /api/worker/alerts/read-all` | Mark as read |
| `GET /api/worker/access` | Who asked, who can see the profile |
| `POST /api/worker/access/:id/allow` | Allow for 30 days: `scopes` |
| `POST /api/worker/access/:id/decline`, `POST /api/worker/access/:id/stop` | Say no, stop sharing |

### Lender

| Request | Used for |
| --- | --- |
| `POST /api/lender/search` | `finId`. Returns `access`: `granted`, `pending` or `required` |
| `POST /api/lender/requests` | Ask for permission: `finId, scopes` |
| `GET /api/lender/requests?status=` | Requests page |
| `GET /api/lender/recent` | Recent profiles |
| `GET /api/lender/profiles/:finId` | The worker's profile, only the shared parts |
| `POST /api/lender/evaluations` | Save an evaluation: `finId` |
| `GET /api/lender/evaluations?search=&risk=&limit=&offset=` | History |

`scopes` can be `income`, `score`, `work` and `payments`. Risk needs score and payments. The loan suggestion also needs income. The repayment estimate needs all four.

## Privacy rules the server enforces

- A lender sees a profile only with the worker's permission, checked on every request.
- Searching or asking gives the same answer whether or not a FinID exists.
- When access ends, the lender's history keeps the date and FinID but hides the name and figures.
- Anyone can register as a lender. Workers see `verified: false` unless you set `lender_profiles.verified` in Supabase.
- The browser's Supabase key cannot read any FinID table.

## Checks

```bash
npm test
```

```bash
npm run lint
```

Tests need no setup: they use a small Postgres inside Node and a stand-in for Supabase login. To use your own local Postgres, set `TEST_DATABASE_URL` and run `npm run test:postgres`. **That database is erased.**

## Choices worth knowing

- **Supabase, not MongoDB.** The first project documents said MongoDB; the owner chose Supabase.
- **Email and password, not phone OTP.** OTP needs a paid SMS service. New emails are not confirmed yet.
- **One app when hosted.** If `frontend/dist` exists, this server also shows the website.
- **Rate limits are kept in memory,** so they reset on restart and are per server.
- **Not built yet:** a model trained on real repayments, reports and exports, and real data connections.
