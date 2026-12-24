import { useQuery } from '@tanstack/react-query';
import { Bell, CreditCard, Gauge, History, House, Inbox, LogOut, Search, User, Wallet } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router';
import { api, auth } from '../lib/api.js';
import { initials } from '../lib/format.js';
import { useSession } from '../lib/useSession.js';
import { Wordmark } from './ui.jsx';

const WORKER_NAV = [
  { to: '/worker', label: 'Home', icon: House, end: true },
  { to: '/worker/income', label: 'Money', icon: Wallet },
  { to: '/worker/score', label: 'My score', icon: Gauge },
  { to: '/worker/finid', label: 'My FinID', icon: CreditCard },
];
const LENDER_NAV = [
  { to: '/lender', label: 'Search', icon: Search, end: true },
  { to: '/lender/requests', label: 'Requests', icon: Inbox },
  { to: '/lender/history', label: 'History', icon: History },
];

function Portal({ home, nav, sideOnly = [], actions, organisation }) {
  const { user } = useSession();
  return (
    <div className="portal">
      <a className="skip-link" href="#content">Skip to content</a>
      <nav className="sidebar" aria-label="Main menu">
        <Wordmark to={home} />
        {[...nav, ...sideOnly].map(({ to, label, icon: Icon, end, count }) => (
          <NavLink key={to} to={to} end={end} className="nav-link">
            <Icon aria-hidden="true" />{label}
            {count > 0 && <span className="count">{count}<span className="sr-only"> new</span></span>}
          </NavLink>
        ))}
        <div className="bottom">
          {organisation && <p className="muted small" style={{ padding: '0 14px 8px' }}>{user.fullName}, {organisation}</p>}
          <button type="button" className="nav-link" onClick={() => auth.logOut()}>
            <LogOut aria-hidden="true" />Log out
          </button>
        </div>
      </nav>
      <header className="topbar">
        <Wordmark to={home} />
        <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
          {actions}
          <Link to={`${home}/account`} className="icon-button" aria-label="My account">
            <span className="avatar" aria-hidden="true">{initials(user.fullName)}</span>
          </Link>
        </div>
      </header>
      <main id="content"><Outlet /></main>
      <nav className="bottom-nav" aria-label="Main menu">
        {nav.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}>
            <span className="pill"><Icon aria-hidden="true" /></span>{label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export function WorkerLayout() {
  const { data } = useQuery({
    queryKey: ['worker', 'alerts', 'unread'],
    queryFn: () => api('/worker/alerts?unread=true'),
  });
  const unread = data?.unread ?? 0;
  return (
    <Portal home="/worker" nav={WORKER_NAV}
      sideOnly={[
        { to: '/worker/alerts', label: 'Alerts', icon: Bell, count: unread },
        { to: '/worker/account', label: 'My account', icon: User },
      ]}
      actions={
        <Link to="/worker/alerts" className="icon-button" aria-label={unread ? `Alerts, ${unread} new` : 'Alerts'}>
          <Bell aria-hidden="true" />{unread > 0 && <span className="dot" />}
        </Link>
      } />
  );
}

export function LenderLayout() {
  const { user } = useSession();
  return <Portal home="/lender" nav={LENDER_NAV} organisation={user.organisationName} />;
}
