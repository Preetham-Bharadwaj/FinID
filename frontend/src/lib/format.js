const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const dayMonthYear = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
});
const indiaDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' });
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const formatMoney = (amount) => money.format(amount);

/** ₹18,200 becomes ₹18.2k, for narrow charts. */
export function formatMoneyShort(amount) {
  if (amount < 1000) return `₹${Math.round(amount)}`;
  if (amount < 100_000) return `₹${Number((amount / 1000).toFixed(1))}k`;
  return `₹${Number((amount / 100_000).toFixed(1))}L`;
}

/** Accepts '2026-12-24' or a full timestamp. */
export const formatDate = (value) =>
  dayMonthYear.format(new Date(value.length === 10 ? `${value}T12:00:00+05:30` : value));

/** '2026-11' becomes 'Nov' or 'Nov 2026'. */
export function formatMonth(month, { year = false } = {}) {
  const [y, m] = month.split('-').map(Number);
  return year ? `${MONTHS[m - 1]} ${y}` : MONTHS[m - 1];
}

export const todayInIndia = () => indiaDate.format(new Date());

export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

export function formatTenure(months) {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years && plural(years, 'year'), (rest || !years) && plural(rest, 'month')].filter(Boolean).join(' ');
}

export const initials = (name) =>
  name.trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase();

export const SCOPES = [
  { id: 'income', label: 'Money I earned', lenderLabel: 'Income history' },
  { id: 'score', label: 'My FinID score', lenderLabel: 'FinID score' },
  { id: 'work', label: 'Days I worked', lenderLabel: 'Work activity' },
  { id: 'payments', label: 'Bills I paid', lenderLabel: 'Bill payments' },
];
