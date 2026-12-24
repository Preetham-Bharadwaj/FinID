import {
  CalendarCheck, CircleCheck, Info, Lightbulb, ReceiptIndianRupee, Star, TrendingDown, TrendingUp, UserCheck, Wallet,
} from 'lucide-react';
import { Link } from 'react-router';
import { formatDate, plural } from '../lib/format.js';
import { ScoreScale } from './ScoreScale.jsx';
import { Tag } from './ui.jsx';

export const NO_SCORE = {
  insufficient_data: "Your score isn't ready yet. Add 3 months of money earned and your work days, and we can work it out.",
  rules_not_approved: 'Scores are switched off right now.',
  not_calculated_yet: "Your score isn't ready yet. Please look again tomorrow.",
};

export function ScoreSummary({ score }) {
  if (score.status !== 'available') return <p>{NO_SCORE[score.reason]}</p>;
  const points = score.change?.points;
  return (
    <>
      <div className="row" style={{ gap: 16 }}>
        <span className="score-number">{score.value}</span>
        <span className="stack tight">
          <strong style={{ fontSize: '1.375rem' }}>{score.category}</strong>
          {points > 0 && <Tag tone="good" icon={TrendingUp}>Up {plural(points, 'point')}</Tag>}
          {points < 0 && <Tag tone="warn" icon={TrendingDown}>Down {plural(-points, 'point')}</Tag>}
        </span>
      </div>
      <ScoreScale score={score} />
      <p className="muted small">
        {score.change && `Compared with ${formatDate(score.change.since)}. `}Trial score, not a CIBIL score.
      </p>
    </>
  );
}

const STEADY = {
  Consistent: { tone: 'good', icon: CircleCheck, label: 'Steady', text: 'You earn about the same most months.' },
  Improving: { tone: 'good', icon: TrendingUp, label: 'Going up', text: 'You earn more now than before.' },
  Irregular: { tone: 'warn', icon: Info, label: 'Up and down', text: 'Your money changes a lot from month to month.' },
};

/** Everyday words for the consistency label. */
export function Steadiness({ consistency }) {
  const known = STEADY[consistency.label];
  if (!known) return <p className="muted">After 3 full months we can tell you if your money is steady.</p>;
  return (
    <div className="row">
      <Tag tone={known.tone} icon={known.icon}>{known.label}</Tag><span>{known.text}</span>
    </div>
  );
}

const ALERTS = {
  low_activity: { icon: CalendarCheck, tone: 'warn', to: '/worker/score', link: 'See tips' },
  score_improved: { icon: TrendingUp, tone: 'good', to: '/worker/score', link: 'See my score' },
  payment_missed: { icon: ReceiptIndianRupee, tone: 'bad', to: '/worker/score', link: 'See what this means' },
  access_request: { icon: UserCheck, tone: '', to: (alert) => `/worker/requests/${alert.relatedId}`, link: 'Answer' },
};

export function AlertRow({ alert, onOpen }) {
  const { icon: Icon, tone, to, link } = ALERTS[alert.type];
  return (
    <li>
      <span className={`chip ${tone}`}><Icon aria-hidden="true" /></span>
      <div className="body">
        <h3>{alert.title}{!alert.read && <> <Tag tone="bad">New</Tag></>}</h3>
        <p>{alert.message}</p>
        <div className="row between">
          <span className="muted small">{formatDate(alert.date)}</span>
          <Link className="link-button" to={typeof to === 'function' ? to(alert) : to} onClick={() => onOpen?.(alert)}>{link}</Link>
        </div>
      </div>
    </li>
  );
}

const FACTOR_ICONS = { income: Wallet, rating: Star, tenure: UserCheck, work: CalendarCheck, payments: ReceiptIndianRupee };

export function FactorList({ items, tone }) {
  return (
    <ul className="item-list">
      {items.map(({ factor, text }) => {
        const Icon = FACTOR_ICONS[factor];
        return (
          <li key={factor} style={{ alignItems: 'center' }}>
            <span className={`chip ${tone}`}><Icon aria-hidden="true" /></span><p className="body">{text}</p>
          </li>
        );
      })}
    </ul>
  );
}

const TIP_ICONS = { add_income: Wallet, add_work_days: CalendarCheck, work_more_days: CalendarCheck, keep_rating: Star };

export function TipList({ tips }) {
  return (
    <ul className="item-list">
      {tips.map(({ id, title, text }) => {
        const Icon = TIP_ICONS[id] ?? Lightbulb;
        return (
          <li key={id}>
            <span className="chip"><Icon aria-hidden="true" /></span>
            <div className="body"><h3>{title}</h3><p>{text}</p></div>
          </li>
        );
      })}
    </ul>
  );
}
