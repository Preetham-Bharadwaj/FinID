import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Button, Listen, Loaded, Notice, PageTitle } from '../../components/ui.jsx';
import { api, post } from '../../lib/api.js';
import { SCOPES, formatDate } from '../../lib/format.js';

export function AccessRequest() {
  const { id } = useParams();
  const query = useQuery({ queryKey: ['worker', 'access'], queryFn: () => api('/worker/access') });
  return (
    <div style={{ maxWidth: 560 }}>
      <Loaded query={query}>
        {({ requests }) => {
          const request = requests.find((r) => r.id === id && r.status === 'pending');
          return request ? <Answer key={id} request={request} /> : (
            <div className="stack">
              <PageTitle tab="Request">This request is closed</PageTitle>
              <p>You already answered it, or its time ran out.</p>
              <Link className="button" to="/worker/finid">See who can see my details</Link>
            </div>
          );
        }}
      </Loaded>
    </div>
  );
}

function Answer({ request }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const asked = SCOPES.filter((scope) => request.requestedScopes.includes(scope.id));
  const [chosen, setChosen] = useState(asked.map((scope) => scope.id));
  const name = request.lender.organisationName;

  const answer = useMutation({
    mutationFn: (allow) =>
      post(`/worker/access/${request.id}/${allow ? 'allow' : 'decline'}`, allow ? { scopes: chosen } : undefined),
    onSuccess: async () => {
      await navigate('/worker/finid');
      client.invalidateQueries({ queryKey: ['worker'] });
    },
  });
  const toggle = (scope) =>
    setChosen((old) => (old.includes(scope) ? old.filter((item) => item !== scope) : [...old, scope]));

  return (
    <div className="stack loose">
      <PageTitle tab="Request">{name} wants to see your details</PageTitle>
      <Listen text={`${name} wants to see your details. They are asking for: ${asked.map((s) => s.label).join(', ')}. You can say yes or no. If you say yes, it stops by itself after 30 days, and you can stop it sooner.`} />
      <p>{request.lender.name} asked on {formatDate(request.requestedAt)}.</p>
      {!request.lender.verified && (
        <Notice>We have not checked this lender. Say yes only if you know them.</Notice>
      )}
      <fieldset className="stack" style={{ gap: 12 }}>
        <legend style={{ marginBottom: 12 }}>What can they see?</legend>
        <div className="choices">
          {asked.map((scope) => (
            <label key={scope.id} className="choice">
              <input type="checkbox" checked={chosen.includes(scope.id)} onChange={() => toggle(scope.id)} />{scope.label}
            </label>
          ))}
        </div>
      </fieldset>
      <p>They also see your name, city and work. Sharing stops by itself after 30 days. You can stop it sooner.</p>
      {answer.isError && <Notice tone="bad">{answer.error.message}</Notice>}
      {chosen.length === 0 && <p role="status">Choose at least one thing to say yes.</p>}
      <div className="two-buttons">
        <Button kind="big" icon={Check} busy={answer.isPending || chosen.length === 0} busyText={answer.isPending ? undefined : 'Yes, allow'}
          onClick={() => answer.mutate(true)}>Yes, allow</Button>
        <Button kind="outline big" icon={X} busy={answer.isPending} onClick={() => answer.mutate(false)}>No</Button>
      </div>
    </div>
  );
}
