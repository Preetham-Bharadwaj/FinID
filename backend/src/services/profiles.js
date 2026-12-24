import {
  calculateScore,
  categoryFor,
  classifyRisk,
  suggestLoan,
} from '../domain/scoring.js';
import { estimateRepayment } from '../domain/repayment.js';
import { buildIndicators, findLowActivity } from '../domain/indicators.js';
import { unavailable } from '../domain/rules.js';
import { addDays, monthOf } from '../lib/dates.js';

/** Reads a worker's records, keeps the score and alerts current, and builds the figures both portals use. */
export function createProfileService({ db, rules, today, model = null }) {
  async function loadRecords(source, workerId) {
    const query = async (text) => (await source.query(text, [workerId])).rows;
    const [profile] = await query('select work_started_on from worker_profiles where account_id = $1');
    return {
      workStartedOn: profile.work_started_on,
      income: await query('select amount, received_on, provenance from income_records where worker_id = $1'),
      work: await query('select work_date, rating, provenance from work_activity_records where worker_id = $1'),
      payments: await query(
        'select id, label, amount, due_on, status, provenance from payment_records where worker_id = $1',
      ),
    };
  }

  const addAlert = (tx, workerId, alert) =>
    tx.query(
      `insert into alerts (worker_id, type, title, message, event_on, related_id, dedupe_key)
       values ($1, $2, $3, $4, $5, $6, $7)
       on conflict (worker_id, dedupe_key)
       do update set title = excluded.title, message = excluded.message`,
      [workerId, alert.type, alert.title, alert.message, alert.eventOn, alert.relatedId ?? null, alert.key],
    );

  async function saveScore(tx, workerId, records, date) {
    const result = calculateScore(buildIndicators(records, date, rules), rules.score);
    if (result.status !== 'available') return;

    const { rows } = await tx.query(
      `select score, calculated_on from score_history
       where worker_id = $1 and rules_version = $2 and calculated_on < $3
       order by calculated_on desc limit 1`,
      [workerId, rules.version, date],
    );
    const previous = rows[0];
    const sameMonth = previous && monthOf(previous.calculated_on) === monthOf(date);
    if (sameMonth && previous.score === result.score) return;

    await tx.query(
      `insert into score_history (worker_id, score, rules_version, factors, calculated_on)
       values ($1, $2, $3, $4, $5)
       on conflict (worker_id, calculated_on, rules_version)
       do update set score = excluded.score, factors = excluded.factors`,
      [workerId, result.score, rules.version, JSON.stringify(result.factors), date],
    );
    await saveScoreAlert(tx, workerId, result.score, date);
  }

  /** Compares with last month, like the change shown beside the score, so the two never disagree. */
  async function saveScoreAlert(tx, workerId, score, date) {
    const key = `score:${rules.version}:${monthOf(date)}`;
    const { rows } = await tx.query(
      `select score from score_history
       where worker_id = $1 and rules_version = $2 and calculated_on < $3
       order by calculated_on desc limit 1`,
      [workerId, rules.version, `${monthOf(date)}-01`],
    );
    const earlier = rows[0]?.score;
    if (earlier === undefined || score <= earlier) {
      // The score can fall again in the same month, for example after removing a wrong entry.
      await tx.query('delete from alerts where worker_id = $1 and dedupe_key = $2', [workerId, key]);
      return;
    }
    const points = score - earlier;
    await addAlert(tx, workerId, {
      type: 'score_improved',
      title: `Your score went up ${points} ${points === 1 ? 'point' : 'points'}`,
      message: `It moved from ${earlier} to ${score}.`,
      eventOn: date,
      key,
    });
  }

  async function saveAlerts(tx, workerId, records, date) {
    const low = findLowActivity(records.work, date, rules.lowActivity);
    if (low) {
      // At most one reminder a week.
      const { rows } = await tx.query(
        `select 1 from alerts where worker_id = $1 and type = 'low_activity' and event_on > $2`,
        [workerId, addDays(date, -7)],
      );
      if (!rows.length) {
        await addAlert(tx, workerId, {
          type: 'low_activity',
          title: 'Fewer work days than usual',
          message: `You worked ${low.recent} days in the last week. You usually work ${low.usual}.`,
          eventOn: date,
          key: `low_activity:${date}`,
        });
      }
    }

    // Only bills a source record marks as missed. A bill with no record says nothing.
    const recentlyMissed = records.payments.filter(
      (p) => p.status === 'missed' && p.due_on <= date && p.due_on >= addDays(date, -60),
    );
    for (const payment of recentlyMissed) {
      await addAlert(tx, workerId, {
        type: 'payment_missed',
        title: `${payment.label} not paid`,
        message: `₹${payment.amount.toLocaleString('en-IN')} is marked unpaid in your records.`,
        eventOn: payment.due_on,
        relatedId: payment.id,
        key: `payment_missed:${payment.id}`,
      });
    }
  }

  /** Runs after records change, and otherwise once a day when the profile is opened. */
  async function refresh(workerId, { force = false } = {}) {
    const date = today();
    if (!force) {
      const { rows } = await db.query('select refreshed_on from worker_profiles where account_id = $1', [workerId]);
      if (rows[0]?.refreshed_on === date) return;
    }
    await db.transaction(async (tx) => {
      await tx.query('select 1 from worker_profiles where account_id = $1 for update', [workerId]);
      const records = await loadRecords(tx, workerId);
      await saveScore(tx, workerId, records, date);
      await saveAlerts(tx, workerId, records, date);
      await tx.query('update worker_profiles set refreshed_on = $2 where account_id = $1', [workerId, date]);
    });
  }

  async function getScoreHistory(workerId) {
    const { rows } = await db.query(
      `select score, calculated_on, rules_version from score_history
       where worker_id = $1 and rules_version = $2 order by calculated_on`,
      [workerId, rules.version],
    );
    return rows;
  }

  function presentScore(indicators, history) {
    // Recheck now, so an old score is not shown once the data no longer supports one.
    const current = calculateScore(indicators, rules.score);
    if (current.status !== 'available') return current;
    const latest = history.at(-1);
    if (!latest) return unavailable('not_calculated_yet');

    const earlier = history.findLast((h) => monthOf(h.calculated_on) < monthOf(latest.calculated_on));
    return {
      status: 'available',
      value: latest.score,
      min: 300,
      max: 900,
      category: categoryFor(latest.score, rules.score),
      levels: rules.score.categories.toReversed(),
      calculatedOn: latest.calculated_on,
      rulesVersion: latest.rules_version,
      change: earlier ? { points: latest.score - earlier.score, since: earlier.calculated_on } : null,
      note: 'Prototype score. Not an official credit bureau or CIBIL score.',
    };
  }

  return {
    refresh,
    addAlert,

    async getOverview(workerId) {
      await refresh(workerId);
      const records = await loadRecords(db, workerId);
      const indicators = buildIndicators(records, today(), rules);
      const history = await getScoreHistory(workerId);
      const score = presentScore(indicators, history);
      const risk = classifyRisk(score.value ?? null, indicators.payments, rules.risk);
      return {
        records,
        indicators,
        history,
        score,
        risk,
        repaymentEstimate: estimateRepayment(model, indicators, rules.score),
        loanSuggestion: suggestLoan(risk, indicators.income.average, rules.loan),
        lowActivity: findLowActivity(records.work, today(), rules.lowActivity),
      };
    },
  };
}
