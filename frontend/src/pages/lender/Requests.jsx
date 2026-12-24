import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { AccessTag } from '../../components/lenderParts.jsx';
import { Loaded, PageTitle } from '../../components/ui.jsx';
import { api } from '../../lib/api.js';
import { formatDate } from '../../lib/format.js';

const FILTERS = {
  All: () => true,
  Waiting: (status) => status === 'pending',
  Allowed: (status) => status === 'granted',
  Declined: (status) => status === 'declined',
  Ended: (status) => ['revoked', 'expired', 'replaced'].includes(status),
};

export function Requests() {
  const [filter, setFilter] = useState('All');
  const query = useQuery({ queryKey: ['lender', 'requests'], queryFn: () => api('/lender/requests') });
  return (
    <div className="stack page">
      <PageTitle tab="Requests">Access requests</PageTitle>
      <div className="segmented" role="group" aria-label="Which requests to show" style={{ justifySelf: 'start' }}>
        {Object.keys(FILTERS).map((name) => (
          <button type="button" key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}>{name}</button>
        ))}
      </div>
      <Loaded query={query}>
        {({ requests }) => {
          const shown = requests.filter((r) => FILTERS[filter](r.status));
          if (!requests.length) {
            return (
              <div className="panel empty">
                <p>You have not asked for any profiles yet.</p>
                <Link className="button" to="/lender">Look up a FinID</Link>
              </div>
            );
          }
          if (!shown.length) return <div className="panel"><p>No requests here.</p></div>;
          return (
            <div className="panel">
              <table className="table">
                <thead><tr><th>FinID</th><th>Name</th><th>Asked on</th><th>Status</th><th><span className="sr-only">Action</span></th></tr></thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.id}>
                      <td data-label="FinID" className="lead">{r.finId}</td>
                      <td data-label="Name">{r.fullName ?? <span className="muted">Name hidden</span>}</td>
                      <td data-label="Asked on">{formatDate(r.requestedAt)}</td>
                      <td data-label="Status"><AccessTag request={r} /></td>
                      <td>
                        {r.status === 'granted' && <Link className="link-button" to={`/lender/profiles/${r.finId}`}>Open profile</Link>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }}
      </Loaded>
    </div>
  );
}
