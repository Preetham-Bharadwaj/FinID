import { readFileSync } from 'node:fs';
import { incomeVariation } from './indicators.js';
import { unavailable } from './rules.js';

/** Trained by ml/train.py. Null switches the estimate off without affecting the rest of the profile. */
export function loadModel(url = new URL('../../config/repayment-model.json', import.meta.url)) {
  try {
    return JSON.parse(readFileSync(url, 'utf8'));
  } catch {
    console.error('The repayment model could not be read. Estimates are off.');
    return null;
  }
}

export function predict(model, input) {
  const logOdds = model.features.reduce((sum, { name, min, max, mean, scale, coefficient }) => {
    // Stay inside the range the model was trained on.
    const value = Math.min(max, Math.max(min, input[name]));
    return sum + (coefficient * (value - mean)) / scale;
  }, model.intercept);
  return 1 / (1 + Math.exp(-logOdds));
}

/**
 * A separate output from the score. It never uses the score, and the score
 * never uses it. Every input is required: we do not guess missing ones.
 */
export function estimateRepayment(model, { income, work, payments }, rules) {
  if (!model) return unavailable('model_not_configured');
  const input = {
    incomeVariation: income.monthsWithData >= rules.minIncomeMonths ? incomeVariation(income) : null,
    onTimeShare: payments.total >= rules.factors.payments.minRecords ? payments.onTime / payments.total : null,
    workDaysPerMonth: work.averageDaysPerMonth,
    rating: work.rating,
    tenureMonths: work.tenureMonths,
  };
  if (Object.values(input).some((value) => value === null)) return unavailable('insufficient_data');

  return {
    status: 'available',
    percent: Math.round(predict(model, input) * 100),
    modelVersion: model.version,
    trainedOn: model.trainingData,
    note: 'Demo model trained on made-up data. Not a guarantee or an approval.',
  };
}
