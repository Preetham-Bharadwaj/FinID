import { useQuery } from '@tanstack/react-query';
import { ChartLine, Gauge, Lightbulb, ThumbsUp, TriangleAlert } from 'lucide-react';
import { ScoreChart } from '../../components/charts.jsx';
import { Listen, Loaded, PageTitle, Panel, SourceTag } from '../../components/ui.jsx';
import { FactorList, NO_SCORE, ScoreSummary, TipList } from '../../components/workerParts.jsx';
import { api } from '../../lib/api.js';

const spokenSummary = ({ score, helping, attention, suggestions }) =>
  [
    score.status === 'available' ? `Your score is ${score.value}. That is ${score.category}.` : NO_SCORE[score.reason],
    helping.length > 0 && `Going well. ${helping.map((item) => item.text).join(' ')}`,
    attention.length > 0 && `Look at this. ${attention.map((item) => item.text).join(' ')}`,
    suggestions.length > 0 && `What you can do. ${suggestions.map((tip) => `${tip.title}.`).join(' ')}`,
  ].filter(Boolean).join(' ');

export function MyScore() {
  const query = useQuery({ queryKey: ['worker', 'insights'], queryFn: () => api('/worker/insights') });
  return (
    <>
      <div className="page-head">
        <PageTitle>My score</PageTitle>
        {query.data && <Listen text={spokenSummary(query.data)} />}
      </div>
      <Loaded query={query}>
        {(data) => (
          <div className="stack page">
            <div className="grid-2">
              <Panel title="Now" icon={Gauge}><ScoreSummary score={data.score} /></Panel>
              {data.history.length >= 3 && (
                <Panel title="Month by month" icon={ChartLine}><ScoreChart history={data.history.slice(-6)} /></Panel>
              )}
            </div>
            <div className="grid-2">
              {data.helping.length > 0 && (
                <Panel title="Going well" icon={ThumbsUp} tone="good"
                  extra={<SourceTag sources={[...new Set(Object.values(data.sources).flat())]} />}>
                  <FactorList items={data.helping} tone="good" />
                </Panel>
              )}
              {data.attention.length > 0 && (
                <Panel title="Look at this" icon={TriangleAlert} tone="warn"><FactorList items={data.attention} tone="warn" /></Panel>
              )}
            </div>
            {data.suggestions.length > 0 && (
              <Panel title="What you can do" icon={Lightbulb}>
                <TipList tips={data.suggestions} />
                <p className="muted small">{data.note}</p>
              </Panel>
            )}
          </div>
        )}
      </Loaded>
    </>
  );
}
