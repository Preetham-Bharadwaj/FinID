export const SCOPES = ['income', 'score', 'work', 'payments'];

const NOT_SHARED = { status: 'not_shared' };

/**
 * Turns the full figures into what one lender may see. Anything outside the
 * granted scopes is replaced, not just hidden. This is the only place that decides.
 */
export function applyScopes({ indicators, score, risk, repaymentEstimate, loanSuggestion }, scopes) {
  const has = (...needed) => needed.every((scope) => scopes.includes(scope));
  const { income, consistency, work, payments } = indicators;
  return {
    income: has('income') ? { status: 'available', ...income, consistency } : NOT_SHARED,
    work: has('work') ? { status: 'available', ...work } : NOT_SHARED,
    payments: has('payments') ? { status: 'available', ...payments } : NOT_SHARED,
    score: has('score') ? score : NOT_SHARED,
    // These combine several kinds of data, so every kind used must be shared.
    risk: has('score', 'payments') ? risk : NOT_SHARED,
    repaymentEstimate: has(...SCOPES) ? repaymentEstimate : NOT_SHARED,
    loanSuggestion: has('income', 'score', 'payments') ? loanSuggestion : NOT_SHARED,
  };
}

/** The short version stored with an evaluation. */
export function summariseForEvaluation(view) {
  const { score, risk, repaymentEstimate } = view;
  return {
    score:
      score.status === 'available'
        ? { status: 'available', value: score.value, category: score.category, rulesVersion: score.rulesVersion }
        : score,
    risk,
    repaymentEstimate,
  };
}

/** Re-applies today's scopes to a stored summary, in case the worker now shares less. */
export function limitSummary(summary, scopes) {
  const has = (...needed) => needed.every((scope) => scopes.includes(scope));
  return {
    score: has('score') ? summary.score : NOT_SHARED,
    risk: has('score', 'payments') ? summary.risk : NOT_SHARED,
    repaymentEstimate: has(...SCOPES) ? summary.repaymentEstimate : NOT_SHARED,
  };
}
