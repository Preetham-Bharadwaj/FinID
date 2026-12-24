import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, KeyRound, LogOut, User } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button, Dialog, Field, Loaded, Notice, PageTitle, Panel } from '../components/ui.jsx';
import { api, auth, post } from '../lib/api.js';
import { formatDate, todayInIndia } from '../lib/format.js';
import { getSession, setSession } from '../lib/session.js';
import { required, useForm } from '../lib/useForm.js';
import { useSession } from '../lib/useSession.js';

function PasswordDialog({ onClose, onDone }) {
  const form = useForm({
    initial: { currentPassword: '', newPassword: '' },
    check: (values) => ({
      ...required({ currentPassword: 'Type your current password.' })(values),
      ...(values.newPassword.length < 8 && { newPassword: 'Use at least 8 letters or numbers.' }),
    }),
    submit: (values) => post('/auth/change-password', values),
    onSuccess: () => onDone('Your password is changed.'),
  });
  return (
    <Dialog title="Change password" onClose={onClose}>
      <form className="stack" {...form.formProps}>
        <Field label="Current password" type="password" autoComplete="current-password" {...form.field('currentPassword')} />
        <Field label="New password" hint="At least 8 letters or numbers" type="password" autoComplete="new-password" {...form.field('newPassword')} />
        {form.message && <Notice tone="bad">{form.message}</Notice>}
        <Button type="submit" kind="wide" busy={form.busy}>Save password</Button>
      </form>
    </Dialog>
  );
}

function DetailsDialog({ profile, onClose, onDone }) {
  const client = useQueryClient();
  const form = useForm({
    initial: {
      fullName: profile.fullName,
      workType: profile.workType,
      city: profile.city,
      workStartedOn: profile.workStartedOn ?? '',
    },
    check: required({ fullName: 'Type your name.', workType: 'Type your work.', city: 'Type your city.' }),
    submit: ({ workStartedOn, ...values }) =>
      api('/worker/profile', { method: 'PATCH', body: { ...values, ...(workStartedOn && { workStartedOn }) } }),
    onSuccess: async (saved) => {
      const session = getSession();
      setSession({ ...session, user: { ...session.user, fullName: saved.fullName } });
      await client.invalidateQueries({ queryKey: ['worker'] });
      onDone('Your details are saved.');
    },
  });
  return (
    <Dialog title="Change my details" onClose={onClose}>
      <form className="stack" {...form.formProps}>
        <Field label="Your name" autoComplete="name" {...form.field('fullName')} />
        <Field label="Your work" {...form.field('workType')} />
        <Field label="Your city" autoComplete="address-level2" {...form.field('city')} />
        <Field label="When did you start this work?" type="date" min="1950-01-01" max={todayInIndia()} {...form.field('workStartedOn')} />
        {form.message && <Notice tone="bad">{form.message}</Notice>}
        <Button type="submit" kind="wide" busy={form.busy}>Save</Button>
      </form>
    </Dialog>
  );
}

function WorkerDetails({ email, onEdit }) {
  const query = useQuery({ queryKey: ['worker', 'profile'], queryFn: () => api('/worker/profile') });
  return (
    <Panel title="My details" icon={User}>
      <Loaded query={query}>
        {(profile) => (
          <>
            <dl className="details">
              <div><dt>Name</dt><dd>{profile.fullName}</dd></div>
              <div><dt>Work</dt><dd>{profile.workType}</dd></div>
              <div><dt>City</dt><dd>{profile.city}</dd></div>
              <div><dt>Started this work</dt><dd>{profile.workStartedOn ? formatDate(profile.workStartedOn) : 'Not added yet'}</dd></div>
              <div><dt>Email</dt><dd>{email}</dd></div>
            </dl>
            <Button kind="outline" onClick={() => onEdit(profile)}>Change my details</Button>
          </>
        )}
      </Loaded>
    </Panel>
  );
}

export function Account() {
  const { user } = useSession();
  const [dialog, setDialog] = useState(null);
  const [saved, setSaved] = useState(null);
  const open = (next) => { setSaved(null); setDialog(next); };
  const close = () => setDialog(null);
  const done = (message) => { close(); setSaved(message); };

  return (
    <div className="stack page" style={{ maxWidth: 560 }}>
      <PageTitle>My account</PageTitle>
      {saved && <Notice tone="good">{saved}</Notice>}
      {user.role === 'worker' ? (
        <WorkerDetails email={user.email} onEdit={(profile) => open({ name: 'details', profile })} />
      ) : (
        <Panel title="My details" icon={User}>
          <dl className="details">
            <div><dt>Name</dt><dd>{user.fullName}</dd></div>
            <div><dt>Organisation</dt><dd>{user.organisationName}</dd></div>
            <div><dt>Email</dt><dd>{user.email}</dd></div>
          </dl>
        </Panel>
      )}
      <div className="stack" style={{ gap: 12 }}>
        {user.role === 'worker' && (
          <Link className="button outline wide" to="/worker/finid"><Eye aria-hidden="true" />Who can see my details</Link>
        )}
        <Button kind="outline wide" icon={KeyRound} onClick={() => open({ name: 'password' })}>Change password</Button>
        <Button kind="danger wide" icon={LogOut} onClick={() => auth.logOut()}>Log out</Button>
      </div>
      {dialog?.name === 'password' && <PasswordDialog onClose={close} onDone={done} />}
      {dialog?.name === 'details' && <DetailsDialog profile={dialog.profile} onClose={close} onDone={done} />}
    </div>
  );
}
