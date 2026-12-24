const formatTenure = (months) => {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts = [];
  if (years) parts.push(`${years} ${years === 1 ? 'year' : 'years'}`);
  if (rest || !years) parts.push(`${rest} ${rest === 1 ? 'month' : 'months'}`);
  return parts.join(' ');
};

/** Plain-language facts, sorted into what helps and what needs attention. Missing data is simply left out. */
export function explainFactors({ consistency, work, payments }, lowActivity) {
  const helping = [];
  const attention = [];

  if (consistency.label === 'Irregular') attention.push({ factor: 'income', text: consistency.explanation });
  else if (consistency.label !== 'Insufficient data') {
    helping.push({ factor: 'income', text: consistency.explanation });
  }

  if (work.rating !== null) {
    const list = work.rating >= 4.5 ? helping : attention;
    list.push({ factor: 'rating', text: `Your customer rating is ${work.rating} out of 5.` });
  }

  if (work.tenureMonths !== null) {
    helping.push({ factor: 'tenure', text: `You have ${formatTenure(work.tenureMonths)} of work history.` });
  }

  if (lowActivity) {
    attention.push({
      factor: 'work',
      text: `You worked ${lowActivity.recent} days in the last week. You usually work ${lowActivity.usual}.`,
    });
  } else if (work.averageDaysPerMonth !== null) {
    helping.push({ factor: 'work', text: `You work about ${work.averageDaysPerMonth} days a month.` });
  }

  if (payments.total > 0) {
    const list = payments.onTime === payments.total ? helping : attention;
    list.push({
      factor: 'payments',
      text: `${payments.onTime} of your last ${payments.total} bills were paid on time.`,
    });
  }
  return { helping, attention };
}

/** Practical tips backed by the worker's own records. None of them promises a higher score. */
export function suggestNextSteps({ income, work }) {
  const tips = [];
  if (income.monthsWithData < 3) {
    tips.push({
      id: 'add_income',
      title: 'Add your income',
      text: 'A few months of income helps complete your profile.',
    });
  }
  if (work.daysThisMonth === null) {
    tips.push({
      id: 'add_work_days',
      title: 'Add the days you worked',
      text: 'Your work days show how regularly you work.',
    });
  } else if (work.averageDaysPerMonth !== null && work.daysThisMonth < work.averageDaysPerMonth) {
    tips.push({
      id: 'work_more_days',
      title: 'Work more days when you can',
      text: `You worked ${work.daysThisMonth} days so far this month. Regular work can help your score.`,
    });
  }
  if (work.rating !== null) {
    tips.push({
      id: 'keep_rating',
      title: work.rating >= 4.5 ? 'Keep your rating above 4.5' : 'Aim for a rating above 4.5',
      text: `You're at ${work.rating} now.`,
    });
  }
  return tips;
}
