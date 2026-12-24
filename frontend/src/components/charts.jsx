import { formatMoney, formatMoneyShort, formatMonth } from '../lib/format.js';

const PLOT_HEIGHT = 190;
const LABEL_ROOM = 32;

export function IncomeChart({ months, average, showAverage = false }) {
  const highest = Math.max(...months.map((m) => m.amount ?? 0));
  const heightOf = (amount) => (highest ? (amount / highest) * (PLOT_HEIGHT - LABEL_ROOM) : 0);
  return (
    <figure className="stack">
      <div className="bars" aria-hidden="true">
        {months.map(({ month, amount }) => (
          <div className="column" key={month}>
            <div className="slot">
              {amount === null ? (
                <span className="no-record">No record</span>
              ) : (
                <>
                  <span className="value">
                    <span className="long">{formatMoney(amount)}</span>
                    <span className="short">{formatMoneyShort(amount)}</span>
                  </span>
                  <span className="bar" style={{ height: heightOf(amount) }} />
                </>
              )}
            </div>
            <span className="month">{formatMonth(month)}</span>
          </div>
        ))}
        {showAverage && average !== null && (
          <span className="average-line" style={{ top: PLOT_HEIGHT - heightOf(average) }} />
        )}
      </div>
      {showAverage && average !== null && (
        <figcaption className="muted" aria-hidden="true"><span className="key-line" />Average {formatMoney(average)}</figcaption>
      )}
      <table className="sr-only">
        <caption>Money earned each month</caption>
        <thead><tr><th scope="col">Month</th><th scope="col">Amount</th></tr></thead>
        <tbody>
          {months.map(({ month, amount }) => (
            <tr key={month}>
              <th scope="row">{formatMonth(month, { year: true })}</th>
              <td>{amount === null ? 'No record' : formatMoney(amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Needs at least three points, so two scores are never drawn as a trend. */
export function ScoreChart({ history }) {
  const scores = history.map((h) => h.score);
  const low = Math.min(...scores) - 20;
  const high = Math.max(...scores) + 20;
  const x = (i) => (i / (history.length - 1)) * 100;
  const y = (score) => ((high - score) / (high - low)) * 100;
  return (
    <figure>
      <div className="line-chart">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={history.map((h, i) => `${x(i)},${y(h.score)}`).join(' ')} fill="none"
            stroke="var(--primary)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {history.map((h, i) => (
          <button type="button" key={h.month} className="point" style={{ left: `${x(i)}%` }}
            aria-label={`${formatMonth(h.month, { year: true })}: score ${h.score}`}>
            <span className="mark" style={{ top: `${y(h.score)}%` }} />
            <span className={`label ${i === 0 || i === history.length - 1 ? 'always' : ''}`} style={{ top: `${y(h.score)}%` }}>{h.score}</span>
          </button>
        ))}
      </div>
      <div className="line-chart-months" aria-hidden="true">
        {history.map((h, i) => <span key={h.month} style={{ left: `${x(i)}%` }}>{formatMonth(h.month)}</span>)}
      </div>
    </figure>
  );
}
