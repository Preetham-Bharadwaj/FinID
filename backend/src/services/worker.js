import { describeConsistency, summariseIncome } from '../domain/indicators.js';
import { explainFactors, suggestNextSteps } from '../domain/insights.js';
import { ApiError, notFound } from '../lib/errors.js';
import { monthOf } from '../lib/dates.js';

const presentAlert = (row) => ({
  id: row.id,
  type: row.type,
  title: row.title,
  message: row.message,
  date: row.event_on,
  relatedId: row.related_id,
  read: row.read_at !== null,
});

/** Every query here is limited to the logged-in worker's own id. */
export function createWorkerService({ db, profiles, rules, today }) {
  async function getProfile(workerId) {
    const { rows } = await db.query(
      `select a.full_name, a.created_at, w.finid, w.city, w.work_type, w.work_started_on
       from accounts a join worker_profiles w on w.account_id = a.id where a.id = $1`,
      [workerId],
    );
    const row = rows[0];
    return {
      finId: row.finid,
      fullName: row.full_name,
      city: row.city,
      workType: row.work_type,
      workStartedOn: row.work_started_on,
      memberSince: row.created_at,
    };
  }

  async function listAlerts(workerId, { unreadOnly = false, limit = 50 } = {}) {
    const { rows } = await db.query(
      `select * from alerts where worker_id = $1 and ($2 = false or read_at is null)
       order by event_on desc, created_at desc limit $3`,
      [workerId, unreadOnly, limit],
    );
    return rows.map(presentAlert);
  }

  async function countUnread(workerId) {
    const { rows } = await db.query(
      'select count(*)::int as count from alerts where worker_id = $1 and read_at is null',
      [workerId],
    );
    return rows[0].count;
  }

  return {
    getProfile,

    async updateProfile(workerId, { fullName, city, workType, workStartedOn }) {
      await db.transaction(async (tx) => {
        await tx.query('update accounts set full_name = coalesce($2, full_name) where id = $1', [
          workerId,
          fullName ?? null,
        ]);
        await tx.query(
          `update worker_profiles set city = coalesce($2, city), work_type = coalesce($3, work_type),
             work_started_on = coalesce($4, work_started_on), updated_at = now()
           where account_id = $1`,
          [workerId, city ?? null, workType ?? null, workStartedOn ?? null],
        );
      });
      if (workStartedOn) await profiles.refresh(workerId, { force: true });
      return getProfile(workerId);
    },

    async getDashboard(workerId) {
      const overview = await profiles.getOverview(workerId);
      const { indicators } = overview;
      return {
        profile: await getProfile(workerId),
        score: overview.score,
        income: indicators.income,
        consistency: indicators.consistency,
        suggestions: suggestNextSteps(indicators),
        alerts: { unread: await countUnread(workerId), latest: await listAlerts(workerId, { limit: 2 }) },
        asOf: today(),
      };
    },

    async getIncome(workerId, months) {
      const { rows } = await db.query(
        `select id, amount, received_on, source, provenance from income_records
         where worker_id = $1 order by received_on desc, created_at desc`,
        [workerId],
      );
      const { rows: work } = await db.query(
        `select to_char(work_date, 'YYYY-MM') as month, count(*)::int as days
         from work_activity_records where worker_id = $1 group by 1`,
        [workerId],
      );
      const workDays = new Map(work.map((row) => [row.month, row.days]));
      const summary = summariseIncome(rows, today(), months);
      const from = `${summary.period.from}-01`;
      return {
        ...summary,
        months: summary.months.map((m) => ({ ...m, workDays: workDays.get(m.month) ?? null })),
        consistency: describeConsistency(summary, rules.consistency),
        records: rows
          .filter((row) => row.received_on >= from && row.received_on <= today())
          .map((row) => ({
            id: row.id,
            amount: row.amount,
            receivedOn: row.received_on,
            source: row.source,
            provenance: row.provenance,
          })),
      };
    },

    async addIncome(workerId, { amount, receivedOn, source }) {
      const { rows } = await db.query(
        `insert into income_records (worker_id, amount, received_on, source, provenance)
         values ($1, $2, $3, $4, 'user_entered') returning id`,
        [workerId, amount, receivedOn, source],
      );
      await profiles.refresh(workerId, { force: true });
      return { id: rows[0].id, amount, receivedOn, source, provenance: 'user_entered' };
    },

    /** Workers can remove what they typed themselves, not records from another source. */
    async deleteIncome(workerId, id) {
      const { rows } = await db.query(
        `delete from income_records
         where id = $1 and worker_id = $2 and provenance = 'user_entered' returning id`,
        [id, workerId],
      );
      if (!rows.length) throw notFound('We could not find that income entry.');
      await profiles.refresh(workerId, { force: true });
    },

    async addWorkDay(workerId, { workDate, category }) {
      const { rows } = await db.query(
        `insert into work_activity_records (worker_id, work_date, category, provenance)
         values ($1, $2, $3, 'user_entered') on conflict (worker_id, work_date) do nothing returning id`,
        [workerId, workDate, category],
      );
      if (!rows.length) throw new ApiError(409, 'ALREADY_ADDED', 'You already added this work day.');
      await profiles.refresh(workerId, { force: true });
      return { id: rows[0].id, workDate, category, provenance: 'user_entered' };
    },

    async getInsights(workerId) {
      const { indicators, history, score, lowActivity } = await profiles.getOverview(workerId);
      // One point per month: the last score of that month.
      const byMonth = new Map(history.map((h) => [monthOf(h.calculated_on), h.score]));
      const { work, payments } = indicators;
      return {
        score,
        history:
          score.status === 'available' ? [...byMonth].map(([month, value]) => ({ month, score: value })) : [],
        ...explainFactors(indicators, lowActivity),
        suggestions: suggestNextSteps(indicators),
        sources: {
          income: indicators.income.provenance,
          work: work.provenance,
          payments: payments.provenance,
        },
        note: 'These steps can help, but they do not guarantee a higher score or a loan.',
      };
    },

    async getAlerts(workerId, unreadOnly) {
      await profiles.refresh(workerId);
      return { unread: await countUnread(workerId), alerts: await listAlerts(workerId, { unreadOnly }) };
    },

    async markAlertRead(workerId, id) {
      const { rows } = await db.query(
        'update alerts set read_at = coalesce(read_at, now()) where id = $1 and worker_id = $2 returning *',
        [id, workerId],
      );
      if (!rows.length) throw notFound('We could not find that alert.');
      return presentAlert(rows[0]);
    },

    markAllAlertsRead: (workerId) =>
      db.query('update alerts set read_at = now() where worker_id = $1 and read_at is null', [workerId]),
  };
}
