import { CircleAlert, CircleCheck, CreditCard, RotateCw, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';

/** Page heading. Sets the tab title and moves screen readers to the new page. */
export function PageTitle({ children, tab = children }) {
  const ref = useRef(null);
  useEffect(() => {
    document.title = `${tab} | FinID`;
  }, [tab]);
  useEffect(() => {
    window.scrollTo(0, 0);
    ref.current.focus({ preventScroll: true });
  }, []);
  return <h1 ref={ref} tabIndex={-1}>{children}</h1>;
}

export function Wordmark({ to = '/' }) {
  return <Link to={to} className="wordmark"><CreditCard aria-hidden="true" />FinID</Link>;
}

export function Button({ busy = false, busyText = 'Please wait…', kind = '', icon: Icon, children, ...props }) {
  return (
    <button type="button" className={`button ${kind}`} aria-disabled={busy || undefined} {...props}
      onClick={busy ? (event) => event.preventDefault() : props.onClick}>
      {Icon && <Icon aria-hidden="true" />}
      {busy ? busyText : children}
    </button>
  );
}

export function Panel({ title, icon: Icon, tone = '', extra, children, ...props }) {
  const id = useId();
  return (
    <section className="panel stack" aria-labelledby={title ? id : undefined} {...props}>
      {title && (
        <div className="row between">
          <div className="panel-title">
            {Icon && <span className={`chip ${tone}`}><Icon aria-hidden="true" /></span>}
            <h2 id={id}>{title}</h2>
          </div>
          {extra}
        </div>
      )}
      {children}
    </section>
  );
}

export function Field({ label, hint, error, prefix, children, type = 'text', ...props }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && <span id={`${id}-hint`} className="muted">{hint}</span>}
      <div className="input-wrap">
        {prefix && <span className="prefix" aria-hidden="true">{prefix}</span>}
        <input id={id} className="input" type={isPassword && visible ? 'text' : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={[hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined}
          {...props} />
        {isPassword && (
          <button type="button" className="link-button suffix" onClick={() => setVisible(!visible)}
            aria-label={visible ? 'Hide password' : 'Show password'}>
            {visible ? 'Hide' : 'Show'}
          </button>
        )}
      </div>
      {children}
      {error && <span id={`${id}-error`} className="field-error"><CircleAlert size={18} aria-hidden="true" />{error}</span>}
    </div>
  );
}

export function Notice({ tone = '', children }) {
  const Icon = tone === 'good' ? CircleCheck : CircleAlert;
  return (
    <div className={`notice ${tone}`} role={tone === 'bad' ? 'alert' : 'status'}>
      <Icon aria-hidden="true" /><div>{children}</div>
    </div>
  );
}

export function Tag({ tone = '', icon: Icon, children }) {
  return <span className={`tag ${tone}`}>{Icon && <Icon size={18} aria-hidden="true" />}{children}</span>;
}

/** Says where numbers came from, right next to them. */
export function SourceTag({ sources = [], viewer = 'worker' }) {
  return (
    <>
      {sources.includes('simulated') && <Tag tone="quiet">Demo data</Tag>}
      {sources.includes('user_entered') && (
        <Tag tone="quiet">{viewer === 'worker' ? 'Added by you' : 'Entered by worker'}</Tag>
      )}
    </>
  );
}

export function Loading() {
  return (
    <div className="loading" role="status">
      <span className="sr-only" style={{ animation: 'none' }}>Loading…</span>
      <span style={{ height: 180 }} /><span style={{ height: 120 }} /><span style={{ height: 120 }} />
    </div>
  );
}

export function LoadError({ error, onRetry }) {
  return (
    <div className="panel empty">
      <Notice tone="bad">{error.message}</Notice>
      <Button icon={RotateCw} kind="outline" onClick={onRetry}>Try again</Button>
    </div>
  );
}

/** Shows loading, then the problem, then the content. Old content stays visible if a reload fails. */
export function Loaded({ query, children }) {
  if (query.data) return children(query.data);
  if (query.isError) return <LoadError error={query.error} onRetry={() => query.refetch()} />;
  return <Loading />;
}

export function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => event.target === ref.current && onClose()}>
      <div className="stack">
        <div className="row between" style={{ flexWrap: 'nowrap' }}>
          <h2 id={id}>{title}</h2>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}><X aria-hidden="true" /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

const canSpeak = 'speechSynthesis' in window;

/** Reads a short summary aloud, for people who find reading hard. */
export function Listen({ text }) {
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => { if (canSpeak) window.speechSynthesis.cancel(); }, []);
  if (!canSpeak) return null;

  const toggle = () => {
    window.speechSynthesis.cancel();
    if (speaking) return setSpeaking(false);
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = 'en-IN';
    speech.rate = 0.9;
    speech.onend = () => setSpeaking(false);
    speech.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(speech);
    return setSpeaking(true);
  };
  return (
    <Button kind="outline" icon={speaking ? VolumeX : Volume2} onClick={toggle}>
      {speaking ? 'Stop' : 'Listen'}
    </Button>
  );
}
