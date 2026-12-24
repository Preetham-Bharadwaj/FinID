// All calendar logic uses India time and plain 'YYYY-MM-DD' / 'YYYY-MM' strings.
const indiaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export const toIndiaDate = (instant) => indiaDate.format(instant);

export const monthOf = (date) => date.slice(0, 7);

export function addDays(date, days) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function addMonths(month, count) {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1 + count, 1)).toISOString().slice(0, 7);
}

/** The last `count` finished months, oldest first. The current month is not included. */
export function lastFullMonths(today, count) {
  const current = monthOf(today);
  return Array.from({ length: count }, (_, i) => addMonths(current, i - count));
}

export function wholeMonthsBetween(from, to) {
  const [y1, m1, d1] = from.split('-').map(Number);
  const [y2, m2, d2] = to.split('-').map(Number);
  return (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
}
