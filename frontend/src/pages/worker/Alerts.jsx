import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCheck } from 'lucide-react';
import { useState } from 'react';
import { Button, Loaded, Notice, PageTitle } from '../../components/ui.jsx';
import { AlertRow } from '../../components/workerParts.jsx';
import { api, post } from '../../lib/api.js';

export function Alerts() {
  const client = useQueryClient();
  const [onlyNew, setOnlyNew] = useState(false);
  const query = useQuery({ queryKey: ['worker', 'alerts', 'all'], queryFn: () => api('/worker/alerts') });
  const refresh = () => client.invalidateQueries({ queryKey: ['worker'] });
  const readOne = useMutation({ mutationFn: (id) => post(`/worker/alerts/${id}/read`), onSettled: refresh });
  const readAll = useMutation({ mutationFn: () => post('/worker/alerts/read-all'), onSuccess: refresh });

  return (
    <div style={{ maxWidth: 720 }}>
      <div className="page-head">
        <PageTitle>Alerts</PageTitle>
        <div className="segmented" role="group" aria-label="Which alerts to show">
          <button type="button" aria-pressed={!onlyNew} onClick={() => setOnlyNew(false)}>All</button>
          <button type="button" aria-pressed={onlyNew} onClick={() => setOnlyNew(true)}>New</button>
        </div>
      </div>
      <Loaded query={query}>
        {({ alerts, unread }) => {
          const shown = onlyNew ? alerts.filter((alert) => !alert.read) : alerts;
          return (
            <div className="stack">
              <h2 className="sr-only">{onlyNew ? 'New alerts' : 'All alerts'}</h2>
              {readAll.isError && <Notice tone="bad">{readAll.error.message}</Notice>}
              <div className="panel">
                {shown.length ? (
                  <ul className="item-list">
                    {shown.map((alert) => (
                      <AlertRow key={alert.id} alert={alert} onOpen={() => !alert.read && readOne.mutate(alert.id)} />
                    ))}
                  </ul>
                ) : (
                  <p>{onlyNew ? 'No new alerts.' : 'No alerts yet. We will tell you here when something changes.'}</p>
                )}
              </div>
              {unread > 0 && (
                <Button kind="outline" icon={CheckCheck} busy={readAll.isPending} onClick={() => readAll.mutate()}>I have seen all</Button>
              )}
            </div>
          );
        }}
      </Loaded>
    </div>
  );
}
