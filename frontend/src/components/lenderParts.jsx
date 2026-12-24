import { CircleAlert, CircleCheck, CircleX, Clock, ShieldAlert, ShieldCheck, ShieldX } from 'lucide-react';
import { formatDate } from '../lib/format.js';
import { Tag } from './ui.jsx';

export const RISK = {
  Low: { tone: 'good', icon: ShieldCheck },
  Medium: { tone: 'warn', icon: ShieldAlert },
  High: { tone: 'bad', icon: ShieldX },
};

export const RiskTag = ({ level }) => <Tag tone={RISK[level].tone} icon={RISK[level].icon}>{level}</Tag>;

/** Why a figure is missing. Never the same as a bad result. */
export function missingText(part) {
  if (part.status === 'not_shared') return 'Not shared by the worker';
  return {
    insufficient_data: 'Not enough information',
    rules_not_approved: 'Switched off',
    model_not_configured: 'Not available',
    no_suggestion_for_risk_level: 'No suggestion at this risk level',
  }[part.reason] ?? 'Not available';
}

export function AccessTag({ request }) {
  switch (request.status) {
    case 'granted':
      return <Tag tone="good" icon={CircleCheck}>Access until {formatDate(request.accessEndsAt)}</Tag>;
    case 'pending':
      return <Tag tone="warn" icon={Clock}>Waiting for worker</Tag>;
    case 'declined':
      return <Tag icon={CircleX}>Declined</Tag>;
    default:
      return <Tag icon={CircleAlert}>Access ended</Tag>;
  }
}
