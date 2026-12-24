import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildIndicators,
  findLowActivity,
  summariseIncome,
  summarisePayments,
} from '../src/domain/indicators.js';
import { estimateRepayment, loadModel, predict } from '../src/domain/repayment.js';
import { defaultRules } from '../src/domain/rules.js';
import { calculateScore, categoryFor, classifyRisk, suggestLoan } from '../src/domain/scoring.js';
import { addDays, addMonths, lastFullMonths, toIndiaDate, wholeMonthsBetween } from '../src/lib/dates.js';
import { FINID_PATTERN, generateFinId } from '../src/lib/finid.js';
import { TODAY, approvedRules, draftRules } from './helpers.js';

const MONTHS = ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
const incomeOf = (amounts) =>
  amounts.flatMap((amount, i) =>
    amount === null ? [] : [{ amount, received_on: `${MONTHS[i]}-10`, provenance: 'simulated' }],
  );
const records = (over = {}) => ({ income: [], work: [], payments: [], workStartedOn: null, ...over });
const indicatorsOf = (over) => buildIndicators(records(over), TODAY, approvedRules);
const bills = (...statuses) =>
  statuses.map((status, i) => ({ status, due_on: `2026-11-${10 + i}`, provenance: 'simulated' }));

test('FinIDs match the pattern and avoid easily confused characters', () => {
  for (let i = 0; i < 500; i += 1) {
    const id = generateFinId();
    assert.match(id, FINID_PATTERN);
    assert.doesNotMatch(id.slice(4), /[01IO]/);
  }
});

test('dates use India time and handle year ends', () => {
  assert.equal(toIndiaDate(new Date('2026-12-31T20:00:00Z')), '2027-01-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.deepEqual(lastFullMonths('2027-01-15', 3), ['2026-10', '2026-11', '2026-12']);
  assert.equal(wholeMonthsBetween('2024-08-25', '2026-12-24'), 27);
});

test('income summary matches the months shown', () => {
  const summary = summariseIncome(incomeOf([18200, 19500, 17800, 21000, 21400, 22100]), TODAY, 6);
  assert.equal(summary.average, 20000);
  assert.deepEqual(summary.lowest, { month: '2026-08', amount: 17800 });
  assert.deepEqual(summary.highest, { month: '2026-11', amount: 22100 });
});

test('a month without records is null, not zero, and does not pull the average down', () => {
  const summary = summariseIncome(incomeOf([20000, null, 20000, null, null, 20000]), TODAY, 6);
  assert.equal(summary.months[1].amount, null);
  assert.equal(summary.average, 20000);
  assert.equal(summary.monthsWithData, 3);
});

test('the unfinished month is kept apart', () => {
  const summary = summariseIncome([{ amount: 500, received_on: '2026-12-02', provenance: 'user_entered' }], TODAY, 6);
  assert.equal(summary.average, null);
  assert.equal(summary.currentMonth.amountSoFar, 500);
});

test('consistency labels', () => {
  const label = (amounts) => indicatorsOf({ income: incomeOf(amounts) }).consistency.label;
  assert.equal(label([20000, 20000, null, null, null, null]), 'Insufficient data');
  assert.equal(label([18200, 19500, 17800, 21000, 21400, 22100]), 'Consistent');
  assert.equal(label([10000, 11000, 12000, 18000, 20000, 22000]), 'Improving');
  assert.equal(label([30000, 5000, 28000, 4000, 30000, 6000]), 'Irregular');
});

test('pending bills are not counted, and no bills is unknown rather than bad', () => {
  assert.deepEqual(summarisePayments([], TODAY).missed, null);
  const summary = summarisePayments(bills('paid_on_time', 'pending', 'missed', 'paid_late'), TODAY);
  assert.deepEqual([summary.total, summary.onTime, summary.late, summary.missed], [3, 1, 1, 1]);
});

test('low activity needs enough history', () => {
  const daysWorked = (from, weeks, perWeek) =>
    Array.from({ length: weeks }, (_, w) =>
      Array.from({ length: perWeek }, (_, d) => ({ work_date: addDays(from, w * 7 + d) })),
    ).flat();
  const history = daysWorked('2026-10-22', 8, 5);
  const low = findLowActivity([...history, { work_date: '2026-12-20' }], TODAY, defaultRules.lowActivity);
  assert.deepEqual([low.recent, low.usual], [1, 5]);
  assert.equal(findLowActivity([...history, ...daysWorked('2026-12-17', 1, 5)], TODAY, defaultRules.lowActivity), null);
  assert.equal(findLowActivity(daysWorked('2026-12-03', 2, 5), TODAY, defaultRules.lowActivity), null);
  assert.equal(findLowActivity([], TODAY, defaultRules.lowActivity), null);
});

const full = {
  income: incomeOf([18200, 19500, 17800, 21000, 21400, 22100]),
  work: MONTHS.flatMap((m) =>
    Array.from({ length: 22 }, (_, i) => ({
      work_date: `${m}-${String(i + 1).padStart(2, '0')}`, rating: 4.7, provenance: 'simulated',
    })),
  ),
  payments: bills(...Array(11).fill('paid_on_time'), 'missed'),
  workStartedOn: '2024-08-10',
};

test('score is repeatable and stays between 300 and 900', () => {
  const first = calculateScore(indicatorsOf(full), approvedRules.score);
  assert.deepEqual(first, calculateScore(indicatorsOf(full), approvedRules.score));
  assert.ok(first.score > 300 && first.score < 900);

  const worst = {
    income: incomeOf([1, 90000, 1, 90000, 1, 90000]),
    payments: bills('missed', 'missed', 'missed'),
    workStartedOn: TODAY,
  };
  assert.equal(calculateScore(indicatorsOf(worst), approvedRules.score).score, 300);
});

test('missing data is left out instead of lowering the score', () => {
  const withoutBills = calculateScore(indicatorsOf({ ...full, payments: [] }), approvedRules.score);
  assert.equal(withoutBills.factors.payments, undefined);
  const badBills = calculateScore(
    indicatorsOf({ ...full, payments: bills('missed', 'missed', 'missed') }),
    approvedRules.score,
  );
  assert.ok(withoutBills.score > badBills.score);
  assert.equal(calculateScore(indicatorsOf({}), approvedRules.score).reason, 'insufficient_data');
});

test('nothing is scored or suggested until the rules are approved', () => {
  assert.equal(calculateScore(indicatorsOf(full), draftRules.score).reason, 'rules_not_approved');
  assert.equal(classifyRisk(800, { total: 5, missed: 0 }, draftRules.risk).reason, 'rules_not_approved');
  assert.equal(suggestLoan({ status: 'available', level: 'Low' }, 20000, draftRules.loan).reason, 'rules_not_approved');
});

test('risk and category boundaries', () => {
  const risk = (score, missed) => classifyRisk(score, { total: 12, missed }, approvedRules.risk).level;
  assert.equal(risk(700, 1), 'Low');
  assert.equal(risk(699, 1), 'Medium');
  assert.equal(risk(700, 2), 'Medium');
  assert.equal(risk(550, 3), 'Medium');
  assert.equal(risk(549, 0), 'High');
  assert.equal(risk(900, 4), 'High');
  assert.equal(classifyRisk(null, { total: 12, missed: 0 }, approvedRules.risk).status, 'unavailable');
  assert.equal(categoryFor(650, approvedRules.score), 'Good');
  assert.equal(categoryFor(649, approvedRules.score), 'Fair');
});

test('loan suggestion is illustrative and absent for high risk', () => {
  const loan = suggestLoan({ status: 'available', level: 'Low' }, 20000, approvedRules.loan);
  assert.deepEqual(
    [loan.amount, loan.yearlyRatePercent, loan.monthlyInstalment, loan.shareOfAverageIncomePercent],
    [25000, 14, 2245, 11],
  );
  assert.equal(loan.illustrative, true);
  assert.equal(suggestLoan({ status: 'available', level: 'High' }, 20000, approvedRules.loan).status, 'unavailable');
});

test('the model gives the same answers as scikit-learn', () => {
  const model = loadModel();
  assert.equal(model.trainingData, 'synthetic');
  for (const { input, probability } of model.examples) {
    assert.ok(Math.abs(predict(model, input) - probability) < 1e-9);
  }
});

test('the repayment estimate needs a model and every input', () => {
  const estimate = (over, model = loadModel()) => estimateRepayment(model, indicatorsOf(over), approvedRules.score);
  const result = estimate(full);
  assert.ok(result.percent > 0 && result.percent < 100);
  assert.equal(result.trainedOn, 'synthetic');
  assert.deepEqual(estimate(full, null), { status: 'unavailable', reason: 'model_not_configured' });
  for (const missing of [{ income: [] }, { work: [] }, { payments: [] }, { workStartedOn: null }]) {
    assert.deepEqual(estimate({ ...full, ...missing }), { status: 'unavailable', reason: 'insufficient_data' });
  }
});
