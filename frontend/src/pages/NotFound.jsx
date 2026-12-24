import { Link } from 'react-router';
import { PageTitle, Wordmark } from '../components/ui.jsx';

export function NotFound() {
  return (
    <div className="entry">
      <header><Wordmark /></header>
      <main className="stack">
        <PageTitle>We can't find this page</PageTitle>
        <p>The link may be old or typed wrong.</p>
        <Link className="button" to="/">Go to the first page</Link>
      </main>
    </div>
  );
}
