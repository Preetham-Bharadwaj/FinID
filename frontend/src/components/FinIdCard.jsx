import { Check, Copy, Share2 } from 'lucide-react';
import { useState } from 'react';
import { initials } from '../lib/format.js';

export function FinIdCard({ name, finId, line, children, className = '' }) {
  return (
    <div className={`id-card ${className}`}>
      <div className="person">
        <span className="photo" aria-hidden="true">{initials(name)}</span>
        <div>
          <p className="name">{name}</p>
          <p className="soft">{line}</p>
        </div>
      </div>
      <div className="stack tight">
        <p className="soft">My FinID</p>
        <p className="number">{finId}</p>
      </div>
      {children}
    </div>
  );
}

export function FinIdActions({ finId }) {
  const [status, setStatus] = useState(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(finId);
      setStatus('copied');
      setTimeout(() => setStatus(null), 2500);
    } catch {
      setStatus('failed');
    }
  };
  // Shares only the number. A lender still has to ask before seeing anything.
  const share = () => navigator.share({ title: 'My FinID', text: `My FinID is ${finId}` }).catch(() => {});

  return (
    <div className="stack tight">
      <div className="actions">
        <button type="button" className="button" onClick={copy}>
          {status === 'copied' ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {status === 'copied' ? 'Copied' : 'Copy'}
        </button>
        {'share' in navigator && (
          <button type="button" className="button" onClick={share}><Share2 aria-hidden="true" />Share</button>
        )}
      </div>
      <p role="status" className={status === 'failed' ? '' : 'sr-only'}>
        {status === 'copied' && 'FinID copied'}
        {status === 'failed' && 'Could not copy. Please write the number down.'}
      </p>
    </div>
  );
}
