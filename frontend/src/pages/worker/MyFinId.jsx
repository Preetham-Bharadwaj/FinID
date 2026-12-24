import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Hand, Mail, User } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { FinIdActions, FinIdCard } from '../../components/FinIdCard.jsx';
import { Button, Dialog, Loaded, Notice, PageTitle, Panel } from '../../components/ui.jsx';
import { api, post } from '../../lib/api.js';
import { SCOPES, formatDate } from '../../lib/format.js';

const scopeWords = (ids) => SCOPES.filter((scope) => ids.includes(scope.id)).map((scope) => scope.label).join(', ');

const PAST = {
  declined: (r) => `You said no on ${formatDate(r.decidedAt)}`,
  revoked: (r) => `You stopped sharing on ${formatDate(r.revokedAt)}`,
  expired: () => 'Time ran out',
  replaced: () => 'A newer request took its place',
};

function StopDialog({ request, onClose }) {
  const client = useQueryClient();
  const stop = useMutation({
    mutationFn: () => post(`/worker/access/${request.id}/stop`),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['worker'] });
      onClose();
    },
  });
  return (
    <Dialog title="Stop sharing?" onClose={onClose}>
      <p><strong>{request.lender.organisationName}</strong> will not be able to see your details any more.</p>
      {stop.isError && <Notice tone="bad">{stop.error.message}</Notice>}
      <div className="two-buttons">
        <Button kind="danger" icon={Hand} busy={stop.isPending} onClick={() => stop.mutate()}>Stop sharing</Button>
        <Button kind="outline" onClick={onClose}>Keep sharing</Button>
      </div>
    </Dialog>
  );
}

export function MyFinId() {
  const profile = useQuery({ queryKey: ['worker', 'profile'], queryFn: () => api('/worker/profile') });
  const access = useQuery({ queryKey: ['worker', 'access'], queryFn: () => api('/worker/access') });
  const [stopping, setStopping] = useState(null);

  return (
    <>
      <div className="page-head"><PageTitle>My FinID</PageTitle></div>
      <div className="grid-2">
        <Loaded query={profile}>
          {(me) => (
            <div className="stack">
              <FinIdCard name={me.fullName} finId={me.finId} line={`${me.workType}, ${me.city}`}>
                <FinIdActions finId={me.finId} />
              </FinIdCard>
              <Panel title="My details" icon={User}>
                <dl className="details">
                  <div><dt>Work</dt><dd>{me.workType}</dd></div>
                  <div><dt>City</dt><dd>{me.city}</dd></div>
                  <div><dt>Started this work</dt><dd>{me.workStartedOn ? formatDate(me.workStartedOn) : 'Not added yet'}</dd></div>
                  <div><dt>On FinID since</dt><dd>{formatDate(me.memberSince)}</dd></div>
                </dl>
                <Link className="link-button" to="/worker/account">Change my details</Link>
              </Panel>
            </div>
          )}
        </Loaded>

        <Loaded query={access}>
          {({ requests }) => {
            const waiting = requests.filter((r) => r.status === 'pending');
            const active = requests.filter((r) => r.status === 'granted');
            const past = requests.filter((r) => PAST[r.status]);
            return (
              <div className="stack">
                {waiting.length > 0 && (
                  <Panel title="Waiting for your answer" icon={Mail} tone="warn">
                    <ul className="item-list">
                      {waiting.map((r) => (
                        <li key={r.id}>
                          <div className="body stack">
                            <div>
                              <h3>{r.lender.organisationName}</h3>
                              <p>wants to see your details. Asked on {formatDate(r.requestedAt)}.</p>
                            </div>
                            <Link className="button" to={`/worker/requests/${r.id}`}>Answer</Link>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </Panel>
                )}
                <Panel title="Who can see my details" icon={Eye}>
                  {active.length ? (
                    <ul className="item-list">
                      {active.map((r) => (
                        <li key={r.id}>
                          <div className="body stack">
                            <div>
                              <h3>{r.lender.organisationName}</h3>
                              <p>Can see: {scopeWords(r.grantedScopes)}</p>
                              <p className="muted small">Until {formatDate(r.accessEndsAt)}</p>
                            </div>
                            <Button kind="danger" icon={Hand} onClick={() => setStopping(r)}>Stop sharing</Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : <p>Nobody right now. A lender can see your details only after you say yes.</p>}
                </Panel>
                {past.length > 0 && (
                  <details className="panel">
                    <summary style={{ fontWeight: 600, cursor: 'pointer' }}>Old requests ({past.length})</summary>
                    <ul className="item-list" style={{ marginTop: 16 }}>
                      {past.map((r) => (
                        <li key={r.id}>
                          <div className="body"><h3>{r.lender.organisationName}</h3><p className="muted">{PAST[r.status](r)}</p></div>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            );
          }}
        </Loaded>
      </div>
      {stopping && <StopDialog request={stopping} onClose={() => setStopping(null)} />}
    </>
  );
}
