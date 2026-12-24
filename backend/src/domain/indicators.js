import { addDays, lastFullMonths, monthOf, wholeMonthsBetween } from '../lib/dates.js';

const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const roundMoney = (value) => Math.round(value * 100) / 100;

const upTo = (records, field, today) => records.filter((record) => record[field] <= today);

const provenanceOf = (records) => [...new Set(records.map((record) => record.provenance))].sort();

/** Monthly income for the last `count` finished months. A month without records is null, not 0. */
export function summariseIncome(incomeRecords, today, count) {
  const records = upTo(incomeRecords, 'received_on', today);
  const totals = new Map();
  for (const record of records) {
    const month = monthOf(record.received_on);
    totals.set(month, roundMoney((totals.get(month) ?? 0) + record.amount));
  }

  const months = lastFullMonths(today, count).map((month) => ({
    month,
    amount: totals.get(month) ?? null,
  }));
  const known = months.filter((entry) => entry.amount !== null);
  const amounts = known.map((entry) => entry.amount);
  const lowest = known.find((entry) => entry.amount === Math.min(...amounts)) ?? null;
  const highest = known.find((entry) => entry.amount === Math.max(...amounts)) ?? null;
  const inPeriod = records.filter((r) => months.some((m) => m.month === monthOf(r.received_on)));

  return {
    currency: 'INR',
    period: { from: months[0].month, to: months.at(-1).month },
    months,
    monthsWithData: known.length,
    average: known.length ? roundMoney(mean(amounts)) : null,
    lowest,
    highest,
    // Shown separately because an unfinished month would look like a drop.
    currentMonth: { month: monthOf(today), amountSoFar: totals.get(monthOf(today)) ?? null },
    provenance: provenanceOf(inPeriod),
  };
}

/** Standard deviation divided by the average: 0 means identical months. */
export function incomeVariation(income) {
  const amounts = income.months.filter((m) => m.amount !== null).map((m) => m.amount);
  if (amounts.length < 2) return null;
  const average = mean(amounts);
  return Math.sqrt(mean(amounts.map((amount) => (amount - average) ** 2))) / average;
}

export function describeConsistency(income, rules) {
  const amounts = income.months.filter((m) => m.amount !== null).map((m) => m.amount);
  if (amounts.length < rules.minMonths) {
    return {
      label: 'Insufficient data',
      explanation: `We need at least ${rules.minMonths} finished months of income to tell.`,
    };
  }

  if (incomeVariation(income) <= rules.consistentMaxVariation) {
    return { label: 'Consistent', explanation: 'Your income is close to your average most months.' };
  }

  const half = Math.floor(amounts.length / 2);
  const growth = mean(amounts.slice(-half)) / mean(amounts.slice(0, half)) - 1;
  if (growth >= rules.improvingMinGrowth) {
    return { label: 'Improving', explanation: 'Your recent months are higher than your earlier ones.' };
  }
  return { label: 'Irregular', explanation: 'Your income changes quite a lot from month to month.' };
}

export function summariseWork(workRecords, workStartedOn, today) {
  const records = upTo(workRecords, 'work_date', today);
  const daysIn = (month) => records.filter((r) => monthOf(r.work_date) === month).length;

  const activeMonths = lastFullMonths(today, 6).map(daysIn).filter((days) => days > 0);
  const latestRating = records
    .filter((record) => record.rating !== null)
    .sort((a, b) => b.work_date.localeCompare(a.work_date))[0];

  return {
    daysThisMonth: records.length ? daysIn(monthOf(today)) : null,
    averageDaysPerMonth: activeMonths.length ? Math.round(mean(activeMonths)) : null,
    rating: latestRating?.rating ?? null,
    ratingProvenance: latestRating?.provenance ?? null,
    tenureMonths:
      workStartedOn && workStartedOn <= today ? wholeMonthsBetween(workStartedOn, today) : null,
    provenance: provenanceOf(records),
  };
}

/** Counts settled bills from the last 12 that fell due. Pending bills are not counted against anyone. */
export function summarisePayments(paymentRecords, today) {
  const settled = upTo(paymentRecords, 'due_on', today)
    .filter((record) => record.status !== 'pending')
    .sort((a, b) => b.due_on.localeCompare(a.due_on))
    .slice(0, 12);
  if (!settled.length) return { total: 0, onTime: null, late: null, missed: null, provenance: [] };

  const count = (status) => settled.filter((record) => record.status === status).length;
  return {
    total: settled.length,
    onTime: count('paid_on_time'),
    late: count('paid_late'),
    missed: count('missed'),
    provenance: provenanceOf(settled),
  };
}

/** Compares the last 7 finished days with the usual week. Null when there is nothing to report. */
export function findLowActivity(workRecords, today, rules) {
  const end = addDays(today, -1);
  const start = addDays(end, -6);
  const days = workRecords.map((record) => record.work_date).filter((date) => date <= end);
  if (!days.length) return null;

  const earliest = addDays(start, -7 * rules.lookbackWeeks);
  const earlier = days.filter((date) => date < start && date >= earliest).sort();
  if (!earlier.length) return null;

  const weeks = Math.min(
    rules.lookbackWeeks,
    Math.floor((Date.parse(start) - Date.parse(earlier[0])) / (7 * 86_400_000)),
  );
  if (weeks < rules.minWeeksOfHistory) return null;

  const usual = Math.round(earlier.length / weeks);
  const recent = days.filter((date) => date >= start).length;
  return recent < usual * rules.shareOfUsual ? { recent, usual, weekEnding: end } : null;
}

export function buildIndicators(records, today, rules) {
  const income = summariseIncome(records.income, today, 6);
  return {
    income,
    consistency: describeConsistency(income, rules.consistency),
    work: summariseWork(records.work, records.workStartedOn, today),
    payments: summarisePayments(records.payments, today),
  };
}
