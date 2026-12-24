import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CircleAlert, Clock, Lock, Search as SearchIcon } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { AccessTag } from '../../components/lenderParts.jsx';
import { Button, Loaded, Notice, PageTitle, Panel } from '../../components/ui.jsx';
import { api, post } from '../../lib/api.js';
import { SCOPES, formatDate } from '../../lib/format.js';

const FORMAT = /^FIN-[2-9A-HJ-NP-Z]{4}$/;

/** Accepts "7k4p", "fin 7k4p" and "FIN-7K4P". */
function cleanFinId(typed) {
  const text = typed.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return `FIN-${text.length > 4 && text.startsWith('FIN') ? text.slice(3) : text}`;
}

function AskPermission({ finId }) {
  const client = useQueryClient();
  const [scopes, setScopes] = useState(SCOPES.map((scope) => scope.id));
  const ask = useMutation({
    mutationFn: () => post('/lender/requests', { finId, scopes }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['lender'] }),
  });
  const toggle = (id) => setScopes((old) => (old.includes(id) ? old.filter((item) => item !== id) : [...old, id]));

  if (ask.isSuccess) return <WaitingPanel finId={finId} />;
  return (
    <Panel title="You need the worker's permission" icon={Lock}>
      <p>If <strong>{finId}</strong> is active, the worker will be asked to share their profile. You'll see it here once they allow it.</p>
      <fieldset>
        <legend style={{ marginBottom: 10 }}>What do you need to see?</legend>
        <div className="choices">
          {SCOPES.map((scope) => (
            <label key={scope.id} className="choice">
              <input type="checkbox" checked={scopes.includes(scope.id)} onChange={() => toggle(scope.id)} />{scope.lenderLabel}
            </label>
          ))}
        </div>
      </fieldset>
      {ask.isError && <Notice tone="bad">{ask.error.message}</Notice>}
      {scopes.length === 0 && <p role="status">Choose at least one.</p>}
      <div>
        <Button busy={ask.isPending || !scopes.length} busyText={ask.isPending ? undefined : 'Send request'} onClick={() => ask.mutate()}>Send request</Button>
      </div>
    </Panel>
  );
}

const WaitingPanel = ({ finId }) => (
  <Panel title="Waiting for the worker" icon={Clock} tone="warn">
    <p>Your request for <strong>{finId}</strong> is sent. If this FinID is active, the worker can say yes or no.</p>
    <Link className="link-button" to="/lender/requests">See my requests</Link>
  </Panel>
);

export function Search() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [typed, setTyped] = useState(state?.finId ?? '');
  const [problem, setProblem] = useState(null);
  const search = useMutation({
    mutationFn: (finId) => post('/lender/search', { finId }),
    onSuccess: (result) => result.access === 'granted' && navigate(`/lender/profiles/${result.finId}`),
  });
  const recent = useQuery({ queryKey: ['lender', 'recent'], queryFn: () => api('/lender/recent') });

  const submit = (event) => {
    event.preventDefault();
    if (search.isPending) return;
    const finId = cleanFinId(typed);
    if (!FORMAT.test(finId)) {
      search.reset();
      setProblem('Enter a FinID like FIN-7K4P.');
      return;
    }
    setProblem(null);
    setTyped(finId);
    search.mutate(finId);
  };

  return (
    <div className="stack page">
      <PageTitle tab="Search">Look up a FinID</PageTitle>
      <form className="stack tight" style={{ gap: 8 }} onSubmit={submit} noValidate>
        <label htmlFor="finid" className="sr-only">FinID</label>
        <div className="search-row">
          <input id="finid" className="input" placeholder="FIN-XXXX" autoComplete="off" autoCapitalize="characters" spellCheck="false"
            value={typed} onChange={(event) => { setTyped(event.target.value); setProblem(null); search.reset(); }}
            aria-invalid={problem ? true : undefined} aria-describedby="finid-help" />
          <Button type="submit" icon={SearchIcon} busy={search.isPending} busyText="Searching…">Search</Button>
        </div>
        <div id="finid-help" role="status">
          {problem ? (
            <span className="field-error"><CircleAlert size={18} aria-hidden="true" />{problem}</span>
          ) : <span className="muted">The worker can find this on their FinID card.</span>}
        </div>
      </form>

      {search.isError && <Notice tone="bad">{search.error.message}</Notice>}
      {search.data?.access === 'required' && <AskPermission key={search.data.finId} finId={search.data.finId} />}
      {search.data?.access === 'pending' && <WaitingPanel finId={search.data.finId} />}

      <Panel title="Recent profiles">
        <Loaded query={recent}>
          {({ profiles }) => (profiles.length ? (
            <table className="table">
              <thead><tr><th>Name</th><th>FinID</th><th>Access</th><th>Last viewed</th><th><span className="sr-only">Open</span></th></tr></thead>
              <tbody>
                {profiles.map((p) => (
                  <tr key={p.id}>
                    <td data-label="Name" className="lead">{p.fullName ?? <span className="muted">Name hidden</span>}</td>
                    <td data-label="FinID">{p.finId}</td>
                    <td data-label="Access"><AccessTag request={p} /></td>
                    <td data-label="Last viewed">{p.lastViewedAt ? formatDate(p.lastViewedAt) : 'Not yet'}</td>
                    <td>{p.status === 'granted' && <Link className="link-button" to={`/lender/profiles/${p.finId}`} aria-label={`Open ${p.fullName}`}>Open</Link>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p>No profiles yet. Ask a worker for the FinID on their card, then search for it above.</p>)}
        </Loaded>
      </Panel>
    </div>
  );
}
