import { useQuery } from '@tanstack/react-query';
import { Bell, Gauge, Lightbulb, Wallet } from 'lucide-react';
import { Link } from 'react-router';
import { AddRecords } from '../../components/AddRecords.jsx';
import { FinIdActions, FinIdCard } from '../../components/FinIdCard.jsx';
import { IncomeChart } from '../../components/charts.jsx';
import { Listen, Loaded, PageTitle, Panel, SourceTag } from '../../components/ui.jsx';
import { AlertRow, NO_SCORE, ScoreSummary, Steadiness, TipList } from '../../components/workerParts.jsx';
import { api } from '../../lib/api.js';
import { formatMoney } from '../../lib/format.js';
import { useSession } from '../../lib/useSession.js';

/** The page in a few spoken sentences. */
function spokenSummary({ profile, score, income, suggestions, alerts }) {
  return [
    `Hello ${profile.fullName}.`,
    `Your FinID is ${profile.finId.replace('FIN-', '').split('').join(' ')}.`,
    score.status === 'available' ? `Your score is ${score.value}. That is ${score.category}.` : NO_SCORE[score.reason],
    income.average !== null && `You earn about ${Math.round(income.average)} rupees a month.`,
    alerts.latest.length > 0 && `Your newest alert: ${alerts.latest[0].title}. ${alerts.latest[0].message}`,
    suggestions.length > 0 && `Tip: ${suggestions[0].title}. ${suggestions[0].text}`,
  ].filter(Boolean).join(' ');
}

export function Home() {
  const { user } = useSession();
  const query = useQuery({ queryKey: ['worker', 'dashboard'], queryFn: () => api('/worker/dashboard') });
  return (
    <>
      <div className="page-head">
        <PageTitle tab="Home">Hello, {user.fullName.split(' ')[0]}</PageTitle>
        {query.data && <Listen text={spokenSummary(query.data)} />}
      </div>
      <Loaded query={query}>{(data) => <HomeContent data={data} />}</Loaded>
    </>
  );
}

function HomeContent({ data }) {
  const { profile, score, income, consistency, suggestions, alerts } = data;
  return (
    <div className="stack page">
      <div className="grid-2">
        <div className="stack">
          <FinIdCard name={profile.fullName} finId={profile.finId} line={`${profile.workType}, ${profile.city}`}>
            <FinIdActions finId={profile.finId} />
          </FinIdCard>
          <AddRecords workType={profile.workType} />
        </div>
        <Panel title="My score" icon={Gauge}>
          <ScoreSummary score={score} />
          <Link className="link-button" to="/worker/score">What changes my score?</Link>
        </Panel>
      </div>

      <Panel title="Money earned" icon={Wallet} extra={<SourceTag sources={income.provenance} />}>
        {income.monthsWithData > 0 ? (
          <>
            <p>You earn about <strong>{formatMoney(income.average)}</strong> a month.</p>
            <IncomeChart months={income.months} average={income.average} />
          </>
        ) : (
          <p>No full month yet. Tap “Add money earned” each time you get paid, and your chart will grow here.</p>
        )}
        {income.currentMonth.amountSoFar !== null && (
          <p>This month so far: <strong>{formatMoney(income.currentMonth.amountSoFar)}</strong></p>
        )}
        {income.monthsWithData > 0 && <Steadiness consistency={consistency} />}
        <Link className="link-button" to="/worker/income">See all my money</Link>
      </Panel>

      <div className="grid-2">
        {suggestions.length > 0 && <Panel title="Tips for you" icon={Lightbulb}><TipList tips={suggestions} /></Panel>}
        <Panel title="Alerts" icon={Bell}>
          {alerts.latest.length ? (
            <ul className="item-list">{alerts.latest.map((alert) => <AlertRow key={alert.id} alert={alert} />)}</ul>
          ) : (
            <p>Nothing new. We will tell you here when something changes.</p>
          )}
          <Link className="link-button" to="/worker/alerts">See all alerts</Link>
        </Panel>
      </div>
    </div>
  );
}
