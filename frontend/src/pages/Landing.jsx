import { ArrowRight, CreditCard, Gauge, ShieldCheck } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router';
import { FinIdCard } from '../components/FinIdCard.jsx';
import { Wordmark } from '../components/ui.jsx';
import { useSession } from '../lib/useSession.js';

const STEPS = [
  { icon: CreditCard, title: 'Create your FinID', text: 'Sign up with your name and type of work.' },
  { icon: Gauge, title: 'See your money and score', text: 'What you earn, how you are doing, and simple tips.' },
  { icon: ShieldCheck, title: 'Share only when you want', text: 'A lender sees your details only after you say yes.' },
];

const QUESTIONS = [
  ['Is this my CIBIL score?', 'No. The FinID score is a trial score made from the work and income in your FinID. It is not from a credit bureau.'],
  ['Who can see my details?', 'Only you, and the lenders you say yes to. You choose what each one sees, and you can stop sharing at any time.'],
  ['Does a FinID mean I will get a loan?', 'No. It helps you show your work and income. Each lender makes their own decision.'],
];

export function Landing() {
  const session = useSession();
  useEffect(() => {
    document.title = 'FinID: your work is your financial identity';
  }, []);

  return (
    <div className="landing">
      <header className="landing-top">
        <Wordmark />
        <nav aria-label="Main menu">
          <a className="link-button hide-small" href="#how">How it works</a>
          {session ? (
            <Link className="button" to={`/${session.user.role}`}>Open my FinID</Link>
          ) : (
            <>
              <Link className="link-button" to="/login">Log in</Link>
              <Link className="button hide-small" to="/signup">Get started</Link>
            </>
          )}
        </nav>
      </header>

      <main>
        <section className="hero">
          <div className="stack loose">
            <h1>Your work is your financial identity.</h1>
            <p>Get one FinID that shows what you earn and how you work, even without a salary slip.</p>
            <div className="row">
              <Link className="button big" to="/signup/worker">Create my FinID</Link>
              <Link className="link-button" to="/login/lender">I'm a lender<ArrowRight size={20} aria-hidden="true" /></Link>
            </div>
          </div>
          <FinIdCard name="Ravi Kumar" finId="FIN-7K4P" line="Delivery partner">
            <p className="soft small">Example card</p>
          </FinIdCard>
        </section>

        <section id="how" className="band">
          <h2>How it works</h2>
          <ol className="steps">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title}>
                <span className="chip"><Icon size={30} aria-hidden="true" /></span>
                <span className="num">Step {i + 1}</span>
                <h3>{title}</h3>
                <p className="muted">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="section sides">
          <div>
            <h2>For workers</h2>
            <p>Delivery, driving, tailoring, daily work or your own small shop. See your score, follow what you earn and get simple tips.</p>
            <Link className="button outline" to="/signup/worker">Create my FinID</Link>
          </div>
          <div>
            <h2>For lenders</h2>
            <p>Look up a FinID and see income, risk level and a repayment estimate, always with the worker's permission.</p>
            <Link className="button outline" to="/login/lender">Log in as a lender</Link>
          </div>
        </section>

        <section className="band">
          <div className="questions">
            <h2>Common questions</h2>
            <div>
              {QUESTIONS.map(([question, answer]) => (
                <details key={question}><summary>{question}</summary><p>{answer}</p></details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer>
        <Wordmark />
        <p className="muted small">FinID is a prototype. Its score is not an official credit bureau score.</p>
      </footer>
    </div>
  );
}
