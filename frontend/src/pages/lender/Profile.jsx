import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, HandCoins, ReceiptIndianRupee, Save, Star, UserCheck, Wallet } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { ScoreScale } from '../../components/ScoreScale.jsx';
import { IncomeChart } from '../../components/charts.jsx';
import { RISK, missingText } from '../../components/lenderParts.jsx';
import { Button, Loading, LoadError, Notice, PageTitle, Panel, SourceTag, Tag } from '../../components/ui.jsx';
import { api, post } from '../../lib/api.js';
import { formatDate, formatMoney, formatMonth, formatTenure, plural } from '../../lib/format.js';

const Missing = ({ part }) => <p className="muted">{missingText(part)}</p>;

export function Profile() {
  const { finId } = useParams();
  const query = useQuery({
    queryKey: ['lender', 'profile', finId],
    queryFn: () => api(`/lender/profiles/${encodeURIComponent(finId)}`),
    // Permission can end at any moment, so never show a saved copy.
    staleTime: 0,
    gcTime: 0,
  });

  // Checked before the data: if access ended, the old figures must disappear too.
  if (query.error?.code === 'CONSENT_REQUIRED' || query.error?.code === 'INVALID_INPUT') {
    return (
      <div className="stack" style={{ maxWidth: 560 }}>
        <PageTitle key="closed" tab="Profile">You can't open this profile</PageTitle>
        <p>The worker has not shared it, or their permission has ended.</p>
        <Link className="button" to="/lender" state={{ finId }}>Look up this FinID</Link>
      </div>
    );
  }
  if (query.data) return <ProfileContent data={query.data} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => query.refetch()} />;
  return <Loading />;
}

function ProfileContent({ data }) {
  const { identity, access, score, risk, repaymentEstimate } = data;
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: () => post('/lender/evaluations', { finId: identity.finId }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['lender', 'evaluations'] }),
    onError: (error) =>
      error.code === 'CONSENT_REQUIRED' && client.invalidateQueries({ queryKey: ['lender', 'profile', identity.finId] }),
  });

  return (
    <div className="stack page">
      <div className="row between">
        <div className="stack tight">
          <PageTitle>{identity.fullName}</PageTitle>
          <p className="muted">{identity.finId}, {identity.workType}, {identity.city}</p>
        </div>
        <div className="row">
          <Tag tone="good" icon={UserCheck}>Access until {formatDate(access.endsAt)}</Tag>
          <Button icon={Save} busy={save.isPending} onClick={() => save.mutate()}>Save evaluation</Button>
        </div>
      </div>
      {save.isSuccess && <Notice tone="good">Saved. <Link to="/lender/history">See history</Link></Notice>}
      {save.isError && <Notice tone="bad">{save.error.message}</Notice>}

      <div className="grid-3">
        <Panel title="FinID score">
          {score.status === 'available' ? (
            <>
              <p className="row"><span className="figure">{score.value}</span><strong>{score.category}</strong></p>
              <ScoreScale score={score} />
              <p className="muted small">Prototype score, not a bureau score. {formatDate(score.calculatedOn)}, rules {score.rulesVersion}.</p>
            </>
          ) : <Missing part={score} />}
        </Panel>
        <Panel title="Risk level"><RiskLevel risk={risk} /></Panel>
        <Panel title="Repayment estimate">
          {repaymentEstimate.status === 'available' ? (
            <>
              <p className="figure">{repaymentEstimate.percent}%</p>
              <div className="meter" aria-hidden="true"><span style={{ width: `${repaymentEstimate.percent}%` }} /></div>
              <p>Estimated chance of repaying on time</p>
              <p className="muted small">{repaymentEstimate.note}</p>
            </>
          ) : <Missing part={repaymentEstimate} />}
        </Panel>
      </div>

      <LoanSuggestion loan={data.loanSuggestion} />

      <div className="grid-2 wide-left">
        <IncomePanel income={data.income} />
        <Behaviour data={data} />
      </div>
    </div>
  );
}

function RiskLevel({ risk }) {
  if (risk.status !== 'available') return <Missing part={risk} />;
  const { icon: Icon, tone } = RISK[risk.level];
  return (
    <>
      <p className="row"><span className={`chip ${tone}`}><Icon aria-hidden="true" /></span><span className="figure">{risk.level}</span></p>
      <div className="risk-steps" aria-hidden="true">
        {Object.keys(RISK).map((level) => (
          <span key={level} className={level === risk.level ? `on ${tone}` : ''}>{level}</span>
        ))}
      </div>
      <p className="muted small">Uses the score and missed bills. Demo limits, not a prediction.</p>
    </>
  );
}

function LoanSuggestion({ loan }) {
  return (
    <Panel title="Suggested loan" icon={HandCoins} extra={<Tag tone="quiet">Illustrative</Tag>}>
      {loan.status === 'available' ? (
        <>
          <p className="figure" style={{ fontSize: '1.75rem' }}>Up to {formatMoney(loan.amount)} at {loan.yearlyRatePercent}% yearly interest</p>
          <p>About {formatMoney(loan.monthlyInstalment)} a month for {loan.termMonths} months, around {loan.shareOfAverageIncomePercent}% of average income.</p>
          <p>Why: {loan.basis.riskLevel.toLowerCase()} risk level and average income of {formatMoney(loan.basis.averageMonthlyIncome)} a month.</p>
          <p className="muted small">{loan.note} The final decision is yours.</p>
        </>
      ) : <Missing part={loan} />}
    </Panel>
  );
}

function IncomePanel({ income }) {
  const shared = income.status === 'available';
  return (
    <Panel title="Income, last 6 months" icon={Wallet} extra={shared && <SourceTag sources={income.provenance} viewer="lender" />}>
      {!shared && <Missing part={income} />}
      {shared && income.monthsWithData === 0 && <p className="muted">No finished month recorded yet.</p>}
      {shared && income.monthsWithData > 0 && (
        <>
          <IncomeChart months={income.months} average={income.average} showAverage />
          <dl className="facts">
            <div><dt>Average</dt><dd>{formatMoney(income.average)}</dd></div>
            <div><dt>Lowest</dt><dd>{formatMoney(income.lowest.amount)}<small>{formatMonth(income.lowest.month)}</small></dd></div>
            <div><dt>Highest</dt><dd>{formatMoney(income.highest.amount)}<small>{formatMonth(income.highest.month)}</small></dd></div>
          </dl>
        </>
      )}
    </Panel>
  );
}

function Behaviour({ data: { income, work, payments } }) {
  const known = (part, value) => (part.status !== 'available' ? missingText(part) : (value ?? 'No record'));
  const rows = [
    [Wallet, 'Income', known(income, income.consistency?.label)],
    [CalendarCheck, 'Work days', known(work, work.averageDaysPerMonth && `About ${work.averageDaysPerMonth} a month`)],
    [Star, 'Customer rating', known(work, work.rating && `${work.rating} out of 5`)],
    [UserCheck, 'Work history', known(work, work.tenureMonths !== null && work.tenureMonths !== undefined ? formatTenure(work.tenureMonths) : null)],
    [ReceiptIndianRupee, 'Bill payments', known(payments, payments.total > 0 ? `${payments.onTime} of last ${payments.total} on time` : null)],
    ...(payments.missed > 0 ? [[ReceiptIndianRupee, 'Missed bills', plural(payments.missed, 'bill')]] : []),
  ];
  const sources = [...new Set([...(work.provenance ?? []), ...(payments.provenance ?? [])])];
  return (
    <Panel title="Behaviour summary" extra={<SourceTag sources={sources} viewer="lender" />}>
      <dl className="details">
        {rows.map(([Icon, label, value]) => (
          <div key={label}><dt className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><Icon size={20} aria-hidden="true" />{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
    </Panel>
  );
}
