import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, CircleCheck, IndianRupee } from 'lucide-react';
import { useState } from 'react';
import { post } from '../lib/api.js';
import { formatMoney, todayInIndia } from '../lib/format.js';
import { required, useForm } from '../lib/useForm.js';
import { Button, Dialog, Field, Notice } from './ui.jsx';

function MoneyDialog({ workType, onClose, onSaved }) {
  const form = useForm({
    initial: { amount: '', receivedOn: todayInIndia(), source: workType },
    check: (values) => ({
      ...required({ receivedOn: 'Choose the day.', source: 'Type where the money came from.' })(values),
      ...(!(Number(values.amount) > 0) && { amount: 'Type how much you got.' }),
    }),
    submit: (values) => post('/worker/income', { ...values, amount: Number(values.amount) }),
    onSuccess: (saved) => onSaved(`${formatMoney(saved.amount)} added.`),
  });
  return (
    <Dialog title="Add money earned" onClose={onClose}>
      <form className="stack" {...form.formProps}>
        <Field label="How much?" prefix="₹" type="number" inputMode="decimal" min="1" step="any" {...form.field('amount')} />
        <Field label="Which day?" type="date" max={todayInIndia()} {...form.field('receivedOn')} />
        <Field label="From where?" {...form.field('source')} />
        {form.message && <Notice tone="bad">{form.message}</Notice>}
        <Button type="submit" kind="wide big" busy={form.busy}>Save</Button>
      </form>
    </Dialog>
  );
}

/** The two things a worker does most: one tap for "I worked today", and adding money. */
export function AddRecords({ workType }) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState(null);
  const refresh = () => client.invalidateQueries({ queryKey: ['worker'] });

  const worked = useMutation({
    mutationFn: () => post('/worker/work-days', { workDate: todayInIndia(), category: workType }),
    onMutate: () => setMessage(null),
    onSuccess: () => {
      setMessage({ tone: 'good', text: 'Today is added to your work days.' });
      return refresh();
    },
    onError: (error) =>
      setMessage(
        error.code === 'ALREADY_ADDED'
          ? { tone: 'good', text: 'Today is already added.' }
          : { tone: 'bad', text: error.message },
      ),
  });

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="two-buttons">
        <Button kind="big" icon={message?.tone === 'good' && worked.isSuccess ? CircleCheck : CalendarCheck}
          busy={worked.isPending} onClick={() => worked.mutate()}>
          I worked today
        </Button>
        <Button kind="outline big" icon={IndianRupee} onClick={() => { setMessage(null); setOpen(true); }}>
          Add money earned
        </Button>
      </div>
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      {open && (
        <MoneyDialog workType={workType} onClose={() => setOpen(false)}
          onSaved={(text) => { setOpen(false); setMessage({ tone: 'good', text }); refresh(); }} />
      )}
    </div>
  );
}
