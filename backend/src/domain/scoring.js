import { incomeVariation } from './indicators.js';
import { unavailable } from './rules.js';

const MIN_SCORE = 300;
const MAX_SCORE = 900;

/** Places a value between "worst" (0) and "best" (1). Works in either direction. */
function normalise(value, { worst, best }) {
  return Math.min(1, Math.max(0, (value - worst) / (best - worst)));
}

function factorValues({ income, work, payments }, rules) {
  const enoughPayments = payments.total >= rules.factors.payments.minRecords;
  return {
    incomeConsistency: incomeVariation(income),
    payments: enoughPayments ? payments.onTime / payments.total : null,
    workFrequency: work.averageDaysPerMonth,
    rating: work.rating,
    tenure: work.tenureMonths,
  };
}

/**
 * Weighted prototype score, 300 to 900. A factor with no data is left out and
 * the other weights are scaled up, so missing data never lowers a score.
 */
export function calculateScore(indicators, rules) {
  if (!rules.approved) return unavailable('rules_not_approved');
  if (indicators.income.monthsWithData < rules.minIncomeMonths) {
    return unavailable('insufficient_data');
  }

  const values = factorValues(indicators, rules);
  const known = Object.keys(rules.factors).filter((name) => values[name] !== null);
  if (known.length < rules.minFactors) return unavailable('insufficient_data');

  const totalWeight = known.reduce((sum, name) => sum + rules.factors[name].weight, 0);
  const factors = Object.fromEntries(
    known.map((name) => [name, normalise(values[name], rules.factors[name])]),
  );
  const share =
    known.reduce((sum, name) => sum + factors[name] * rules.factors[name].weight, 0) / totalWeight;

  return {
    status: 'available',
    score: Math.round(MIN_SCORE + share * (MAX_SCORE - MIN_SCORE)),
    factors,
  };
}

export function categoryFor(score, rules) {
  return rules.categories.find((category) => score >= category.min).label;
}

/** Separate from the score: it also looks at missed payments. */
export function classifyRisk(score, payments, rules) {
  if (!rules.approved) return unavailable('rules_not_approved');
  if (score === null || payments.total === 0) return unavailable('insufficient_data');

  const fits = ({ minScore, maxMissedPayments }) =>
    score >= minScore && payments.missed <= maxMissedPayments;
  let level = 'High';
  if (fits(rules.low)) level = 'Low';
  else if (fits(rules.medium)) level = 'Medium';
  return { status: 'available', level };
}

/** Illustrative only. Never an offer, an approval or a promise. */
export function suggestLoan(risk, averageIncome, rules) {
  if (!rules.approved) return unavailable('rules_not_approved');
  if (risk.status !== 'available' || averageIncome === null) return unavailable('insufficient_data');

  const terms = rules[risk.level.toLowerCase()];
  if (!terms) return unavailable('no_suggestion_for_risk_level');

  const amount =
    Math.floor((averageIncome * terms.incomeMultiple) / rules.roundDownTo) * rules.roundDownTo;
  if (amount <= 0) return unavailable('insufficient_data');

  const monthlyRate = terms.yearlyRate / 1200;
  const instalment = (amount * monthlyRate) / (1 - (1 + monthlyRate) ** -rules.termMonths);
  return {
    status: 'available',
    illustrative: true,
    amount,
    yearlyRatePercent: terms.yearlyRate,
    termMonths: rules.termMonths,
    monthlyInstalment: Math.round(instalment),
    shareOfAverageIncomePercent: Math.round((instalment / averageIncome) * 100),
    basis: { riskLevel: risk.level, averageMonthlyIncome: averageIncome },
    note: 'Based on demo rules. This is not a loan offer or approval.',
  };
}

/** The Python model is a later step. Until it exists we never make up a percentage. */
export function estimateRepayment() {
  return unavailable('model_not_configured');
}
