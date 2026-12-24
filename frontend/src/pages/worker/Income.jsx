import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, ReceiptIndianRupee, Trash2, Wallet } from 'lucide-react';
import { useState } from 'react';
import { AddRecords } from '../../components/AddRecords.jsx';
import { IncomeChart } from '../../components/charts.jsx';
import { Button, Dialog, Loaded, Notice, PageTitle, Panel, SourceTag } from '../../components/ui.jsx';
import { Steadiness } from '../../components/workerParts.jsx';
import { api } from '../../lib/api.js';
import { formatDate, formatMoney, formatMonth, plural } from '../../lib/format.js';

function RemoveDialog({ record, onClose }) {
  const client = useQueryClient();
  const remove = useMutation({
    mutationFn: () => api(`/worker/income/${record.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['worker'] });
      onClose();
    },
  });
  return (
    <Dialog title="Remove this?" onClose={onClose}>
      <p><strong>{formatMoney(record.amount)}</strong> on {formatDate(record.receivedOn)}, {record.source}</p>
      {remove.isError && <Notice tone="bad">{remove.error.message}</Notice>}
      <div className="two-buttons">
        <Button kind="danger" icon={Trash2} busy={remove.isPending} onClick={() => remove.mutate()}>Remove</Button>
        <Button kind="outline" onClick={onClose}>Keep it</Button>
      </div>
    </Dialog>
  );
}

export function Income() {
  const [months, setMonths] = useState(6);
  const [removing, setRemoving] = useState(null);
  const query = useQuery({
    queryKey: ['worker', 'income', months],
    queryFn: () => api(`/worker/income?months=${months}`),
    placeholderData: keepPreviousData,
  });
  const profile = useQuery({ queryKey: ['worker', 'profile'], queryFn: () => api('/worker/profile') });

  return (
    <>
      <div className="page-head">
        <PageTitle>Money earned</PageTitle>
        <div className="segmented" role="group" aria-label="How many months to show">
          {[3, 6].map((count) => (
            <button type="button" key={count} aria-pressed={months === count} onClick={() => setMonths(count)}>{count} months</button>
          ))}
        </div>
      </div>
      <Loaded query={query}>
        {(income) => (
          <div className="stack page">
            {profile.data && <AddRecords workType={profile.data.workType} />}
            <Panel title="Each month" icon={Wallet} extra={<SourceTag sources={income.provenance} />}>
              {income.monthsWithData ? (
                <>
                  <IncomeChart months={income.months} average={income.average} showAverage />
                  <dl className="facts">
                    <div><dt>Average</dt><dd>{formatMoney(income.average)}</dd></div>
                    <div><dt>Lowest</dt><dd>{formatMoney(income.lowest.amount)}<small>{formatMonth(income.lowest.month)}</small></dd></div>
                    <div><dt>Highest</dt><dd>{formatMoney(income.highest.amount)}<small>{formatMonth(income.highest.month)}</small></dd></div>
                  </dl>
                  <Steadiness consistency={income.consistency} />
                </>
              ) : (
                <p>No full month yet. This month will show here when it is finished.</p>
              )}
              {income.currentMonth.amountSoFar !== null && (
                <p>This month so far: <strong>{formatMoney(income.currentMonth.amountSoFar)}</strong></p>
              )}
            </Panel>

            <div className="grid-2">
              <Panel title="Work days" icon={CalendarDays}>
                <dl className="details">
                  {income.months.toReversed().map((m) => (
                    <div key={m.month}>
                      <dt>{formatMonth(m.month, { year: true })}</dt>
                      <dd>{m.workDays === null ? 'No record' : plural(m.workDays, 'day')}</dd>
                    </div>
                  ))}
                </dl>
              </Panel>
              <Panel title="Payments you got" icon={ReceiptIndianRupee}>
                {income.records.length ? (
                  <ul className="item-list">
                    {income.records.map((record) => (
                      <li key={record.id} style={{ alignItems: 'center' }}>
                        <div className="body">
                          <h3>{formatMoney(record.amount)}</h3>
                          <p className="muted small">{formatDate(record.receivedOn)}, {record.source}</p>
                        </div>
                        {record.provenance === 'user_entered' ? (
                          <button type="button" className="icon-button" aria-label={`Remove ${formatMoney(record.amount)} on ${formatDate(record.receivedOn)}`}
                            onClick={() => setRemoving(record)}>
                            <Trash2 aria-hidden="true" />
                          </button>
                        ) : <SourceTag sources={[record.provenance]} />}
                      </li>
                    ))}
                  </ul>
                ) : <p>Nothing added yet.</p>}
              </Panel>
            </div>
          </div>
        )}
      </Loaded>
      {removing && <RemoveDialog record={removing} onClose={() => setRemoving(null)} />}
    </>
  );
}
