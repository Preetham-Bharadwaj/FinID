import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useDeferredValue, useState } from 'react';
import { Link } from 'react-router';
import { RiskTag, missingText } from '../../components/lenderParts.jsx';
import { Button, Loaded, PageTitle } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { formatDate } from '../../lib/format.js';

const PAGE = 20;
const Missing = ({ children }) => <span className="muted">{children}</span>;

function Figure({ row, part, children }) {
  if (!row.accessActive) return <Missing>Access ended</Missing>;
  const value = row[part];
  return value.status === 'available' ? children(value) : <Missing>{missingText(value)}</Missing>;
}

export function History() {
  const [typed, setTyped] = useState('');
  const [risk, setRisk] = useState('');
  const [page, setPage] = useState(0);
  const search = useDeferredValue(typed.trim());
  const params = new URLSearchParams({
    limit: PAGE, offset: page * PAGE, ...(search && { search }), ...(risk && { risk }),
  });
  const query = useQuery({
    queryKey: ['lender', 'evaluations', params.toString()],
    queryFn: () => api(`/lender/evaluations?${params}`),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="stack page">
      <PageTitle tab="History">Evaluation history</PageTitle>
      <div className="row">
        <label htmlFor="history-search" className="sr-only">Search by name or FinID</label>
        <input id="history-search" type="search" className="input" style={{ width: 280 }} placeholder="Name or FinID" maxLength={100}
          value={typed} onChange={(event) => { setTyped(event.target.value); setPage(0); }} />
        <div className="segmented" role="group" aria-label="Risk level">
          {['', 'Low', 'Medium', 'High'].map((level) => (
            <button type="button" key={level} aria-pressed={risk === level} onClick={() => { setRisk(level); setPage(0); }}>{level || 'All'}</button>
          ))}
        </div>
      </div>
      <Loaded query={query}>
        {({ evaluations, total }) => {
          if (!evaluations.length) {
            return (
              <div className="panel">
                <p>{search || risk ? 'Nothing matches. Try another name or risk level.' : 'No evaluations yet. Open a profile and choose “Save evaluation”.'}</p>
              </div>
            );
          }
          return (
            <div className="panel stack">
              <table className="table">
                <thead><tr><th>Name</th><th>FinID</th><th>Date</th><th>Score</th><th>Risk level</th><th>Repayment estimate</th><th><span className="sr-only">Open</span></th></tr></thead>
                <tbody>
                  {evaluations.map((row) => (
                    <tr key={row.id}>
                      <td data-label="Name" className="lead">{row.fullName ?? <Missing>Name hidden</Missing>}</td>
                      <td data-label="FinID">{row.finId}</td>
                      <td data-label="Date" className="number">{formatDate(row.createdAt)}</td>
                      <td data-label="Score" className="number"><Figure row={row} part="score">{(s) => s.value}</Figure></td>
                      <td data-label="Risk level"><Figure row={row} part="risk">{(r) => <RiskTag level={r.level} />}</Figure></td>
                      <td data-label="Repayment estimate" className="number"><Figure row={row} part="repaymentEstimate">{(e) => `${e.percent}%`}</Figure></td>
                      <td>{row.accessActive && <Link className="link-button" to={`/lender/profiles/${row.finId}`} aria-label={`Open ${row.fullName}`}>Open</Link>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {total > PAGE && (
                <div className="row between">
                  <span className="muted">{page * PAGE + 1} to {page * PAGE + evaluations.length} of {total}</span>
                  <div className="row">
                    {page > 0 && <Button kind="outline" onClick={() => setPage(page - 1)}>Newer</Button>}
                    {(page + 1) * PAGE < total && <Button kind="outline" onClick={() => setPage(page + 1)}>Older</Button>}
                  </div>
                </div>
              )}
            </div>
          );
        }}
      </Loaded>
    </div>
  );
}
