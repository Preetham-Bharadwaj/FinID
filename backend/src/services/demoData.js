import { addDays, addMonths, monthOf } from '../lib/dates.js';
import { defaultRules } from '../domain/rules.js';
import { createProfileService } from './profiles.js';

const lastDayOf = (month) => addDays(`${addMonths(month, 1)}-01`, -1);

/** Spreads work days evenly over the month, e.g. 22 days across 30. */
function workDates(month, count) {
  const length = Number(lastDayOf(month).slice(8));
  return Array.from({ length: count }, (_, i) =>
    addDays(`${month}-01`, Math.floor((i * length) / count)),
  );
}

/**
 * Fills one worker with six months of made-up records, all marked "simulated".
 * Score history is worked out by the real rules, month by month, not typed in.
 */
export async function addDemoRecords({ db, workerId, plan, today, rules = defaultRules }) {
  const months = plan.income.map((_, i) => addMonths(monthOf(today), i - plan.income.length));

  await db.transaction(async (tx) => {
    for (const [i, month] of months.entries()) {
      // Two payouts a month.
      const half = Math.round(plan.income[i] / 2);
      for (const [amount, date] of [
        [half, `${month}-15`],
        [plan.income[i] - half, lastDayOf(month)],
      ]) {
        await tx.query(
          `insert into income_records (worker_id, amount, received_on, source, provenance)
           values ($1, $2, $3, 'Demo platform payout', 'simulated')`,
          [workerId, amount, date],
        );
      }
      for (const date of workDates(month, plan.workDays[i])) {
        await tx.query(
          `insert into work_activity_records (worker_id, work_date, category, rating, provenance)
           values ($1, $2, $3, $4, 'simulated')`,
          [workerId, date, plan.workType, plan.ratings[i]],
        );
      }
      for (const [bill, label] of ['Mobile bill', 'Electricity bill'].entries()) {
        const missed = plan.missed.includes(`${i}:${bill}`);
        const due = `${month}-${bill ? '20' : '05'}`;
        await tx.query(
          `insert into payment_records (worker_id, label, amount, due_on, paid_on, status, provenance)
           values ($1, $2, $3, $4, $5, $6, 'simulated')`,
          [workerId, label, bill ? 640 : 299, due, missed ? null : due, missed ? 'missed' : 'paid_on_time'],
        );
      }
    }
    // This month: about five days a week, then a quiet last week to show the low activity alert.
    for (let date = `${monthOf(today)}-01`; date < addDays(today, -7); date = addDays(date, 1)) {
      if (Number(date.slice(8)) % 7 < 5) {
        await tx.query(
          `insert into work_activity_records (worker_id, work_date, category, rating, provenance)
           values ($1, $2, $3, $4, 'simulated')`,
          [workerId, date, plan.workType, plan.ratings.at(-1)],
        );
      }
    }
  });

  const checkpoints = [...months.slice(1).map((month) => `${month}-01`), `${monthOf(today)}-01`, today];
  for (const date of new Set(checkpoints)) {
    const profiles = createProfileService({ db, rules, today: () => date });
    await profiles.refresh(workerId, { force: true });
  }
}

export const RAVI = {
  workType: 'Delivery partner',
  income: [18200, 19500, 17800, 21000, 21400, 22100],
  workDays: [21, 21, 20, 23, 23, 24],
  ratings: [4.5, 4.5, 4.6, 4.6, 4.7, 4.7],
  missed: ['4:0'],
};
