import { ArrowLeft, ArrowRight, Briefcase, Landmark } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button, Field, Notice, PageTitle, Wordmark } from '../components/ui.jsx';
import { auth } from '../lib/api.js';
import { todayInIndia } from '../lib/format.js';
import { required, useForm } from '../lib/useForm.js';

const SHORT_PASSWORD = 'Use at least 8 letters or numbers.';

function EntryPage({ back, children }) {
  return (
    <div className="entry">
      <header>
        <Wordmark />
        {back && <Link className="link-button" to={back}><ArrowLeft size={20} aria-hidden="true" />Back</Link>}
      </header>
      <main className="stack loose">{children}</main>
    </div>
  );
}

const ROLES = [
  { role: 'worker', icon: Briefcase, title: "I'm a worker", logIn: 'See my FinID, money and score', signUp: 'Get my own FinID' },
  { role: 'lender', icon: Landmark, title: "I'm a lender", logIn: 'Look up a FinID', signUp: 'Review profiles with permission' },
];

export function ChooseRole({ signUp = false }) {
  return (
    <EntryPage back="/">
      <PageTitle tab={signUp ? 'Sign up' : 'Log in'}>{signUp ? 'Who are you?' : 'Who is logging in?'}</PageTitle>
      <div className="stack">
        {ROLES.map(({ role, icon: Icon, title, ...text }) => (
          <Link key={role} className="role-choice" to={`${signUp ? '/signup' : '/login'}/${role}`}>
            <span className="chip"><Icon size={32} aria-hidden="true" /></span>
            <span><strong>{title}</strong><span className="muted">{signUp ? text.signUp : text.logIn}</span></span>
            <ArrowRight className="go" aria-hidden="true" />
          </Link>
        ))}
      </div>
      <p>
        {signUp ? 'Already have an account? ' : 'New to FinID? '}
        <Link to={signUp ? '/login' : '/signup'}>{signUp ? 'Log in' : 'Create an account'}</Link>
      </p>
    </EntryPage>
  );
}

export function LogIn({ role }) {
  const other = role === 'worker' ? 'lender' : 'worker';
  const form = useForm({
    initial: { email: '', password: '' },
    check: required({ email: 'Type your email.', password: 'Type your password.' }),
    submit: (values) => auth.logIn({ ...values, role }),
  });
  return (
    <EntryPage back="/login">
      <div className="stack tight">
        <PageTitle tab="Log in">{role === 'worker' ? 'Worker login' : 'Lender login'}</PageTitle>
        <p className="muted">Not a {role}? <Link to={`/login/${other}`}>Log in as a {other}</Link></p>
      </div>
      <form className="stack" {...form.formProps}>
        <Field label={role === 'lender' ? 'Work email' : 'Email'} type="email" autoComplete="username" {...form.field('email')} />
        <Field label="Password" type="password" autoComplete="current-password" {...form.field('password')} />
        <Link to="/forgot-password">Forgot password?</Link>
        {form.message && <Notice tone="bad">{form.message}</Notice>}
        <Button type="submit" kind="wide big" busy={form.busy}>Log in</Button>
      </form>
      <p>New here? <Link to={`/signup/${role}`}>{role === 'worker' ? 'Create my FinID' : 'Create a lender account'}</Link></p>
    </EntryPage>
  );
}

const WORK_TYPES = [
  'Delivery partner', 'Driver', 'Domestic worker', 'Construction worker', 'Tailor', 'Electrician',
  'Plumber', 'Shop owner or vendor', 'Beautician', 'Freelancer', 'Student with part-time work',
];

export function SignUp({ role }) {
  const isWorker = role === 'worker';
  const form = useForm({
    initial: isWorker
      ? { fullName: '', workType: '', city: '', workStartedOn: '', email: '', password: '' }
      : { fullName: '', organisationName: '', email: '', password: '' },
    check: (values) => ({
      ...required({
        fullName: 'Type your name.',
        ...(isWorker
          ? { workType: 'Type or choose your work.', city: 'Type your city.' }
          : { organisationName: 'Type your organisation name.' }),
        email: 'Type your email.',
      })(values),
      ...(values.password.length < 8 && { password: SHORT_PASSWORD }),
    }),
    submit: ({ workStartedOn, ...values }) =>
      auth.register(role, { ...values, ...(workStartedOn && { workStartedOn }) }),
  });
  return (
    <EntryPage back="/signup">
      <div className="stack tight">
        <PageTitle tab="Sign up">{isWorker ? 'Create your FinID' : 'Create a lender account'}</PageTitle>
        {isWorker && <p className="muted">It takes about two minutes.</p>}
      </div>
      <form className="stack" {...form.formProps}>
        <Field label="Your name" autoComplete="name" {...form.field('fullName')} />
        {isWorker ? (
          <>
            <Field label="Your work" hint="Choose from the list or type your own" list="work-types" {...form.field('workType')}>
              <datalist id="work-types">{WORK_TYPES.map((type) => <option key={type} value={type} />)}</datalist>
            </Field>
            <Field label="Your city" autoComplete="address-level2" {...form.field('city')} />
            <Field label="When did you start this work?" hint="You can leave this empty" type="date"
              min="1950-01-01" max={todayInIndia()} {...form.field('workStartedOn')} />
          </>
        ) : (
          <Field label="Organisation name" autoComplete="organization" {...form.field('organisationName')} />
        )}
        <Field label={isWorker ? 'Email' : 'Work email'} type="email" autoComplete="username" {...form.field('email')} />
        <Field label="Make a password" hint="At least 8 letters or numbers" type="password" autoComplete="new-password" {...form.field('password')} />
        {form.message && <Notice tone="bad">{form.message}</Notice>}
        <Button type="submit" kind="wide big" busy={form.busy}>{isWorker ? 'Create my FinID' : 'Create account'}</Button>
      </form>
      <p>Already have an account? <Link to={`/login/${role}`}>Log in</Link></p>
    </EntryPage>
  );
}

export function ForgotPassword() {
  const [sent, setSent] = useState(false);
  const form = useForm({
    initial: { email: '' },
    check: required({ email: 'Type your email.' }),
    submit: ({ email }) => auth.forgotPassword(email),
    onSuccess: () => setSent(true),
  });
  return (
    <EntryPage back="/login">
      <PageTitle tab="Forgot password">Forgot your password?</PageTitle>
      {sent ? (
        <Notice tone="good">Check your email. If it has a FinID account, we have sent a link to make a new password.</Notice>
      ) : (
        <form className="stack" {...form.formProps}>
          <p>Type your email. We will send you a link to make a new one.</p>
          <Field label="Email" type="email" autoComplete="username" {...form.field('email')} />
          {form.message && <Notice tone="bad">{form.message}</Notice>}
          <Button type="submit" kind="wide big" busy={form.busy}>Send link</Button>
        </form>
      )}
    </EntryPage>
  );
}

/** The link in the email brings a short-lived token after the # in the address. */
export function ResetPassword() {
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('access_token'));
  const [done, setDone] = useState(false);
  const form = useForm({
    initial: { password: '' },
    check: ({ password }) => (password.length < 8 ? { password: SHORT_PASSWORD } : {}),
    submit: ({ password }) => auth.resetPassword(token, password),
    onSuccess: () => {
      window.history.replaceState(null, '', window.location.pathname);
      setDone(true);
    },
  });
  if (done) {
    return (
      <EntryPage>
        <PageTitle key="done" tab="New password">Your new password is ready</PageTitle>
        <Link className="button big" to="/login">Log in</Link>
      </EntryPage>
    );
  }
  if (!token) {
    return (
      <EntryPage>
        <PageTitle tab="New password">This link has expired</PageTitle>
        <p>Links work for a short time only. Ask for a new one.</p>
        <Link className="button big" to="/forgot-password">Send a new link</Link>
      </EntryPage>
    );
  }
  return (
    <EntryPage>
      <PageTitle tab="New password">Make a new password</PageTitle>
      <form className="stack" {...form.formProps}>
        <Field label="New password" hint="At least 8 letters or numbers" type="password" autoComplete="new-password" {...form.field('password')} />
        {form.message && <Notice tone="bad">{form.message} <Link to="/forgot-password">Send a new link</Link></Notice>}
        <Button type="submit" kind="wide big" busy={form.busy}>Save password</Button>
      </form>
    </EntryPage>
  );
}
