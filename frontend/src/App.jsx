import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router';
import { LenderLayout, WorkerLayout } from './components/Layout.jsx';
import { useSession } from './lib/useSession.js';
import { Account } from './pages/Account.jsx';
import { ChooseRole, ForgotPassword, LogIn, ResetPassword, SignUp } from './pages/Entry.jsx';
import { Landing } from './pages/Landing.jsx';
import { NotFound } from './pages/NotFound.jsx';
import { History } from './pages/lender/History.jsx';
import { Profile } from './pages/lender/Profile.jsx';
import { Requests } from './pages/lender/Requests.jsx';
import { Search } from './pages/lender/Search.jsx';
import { AccessRequest } from './pages/worker/AccessRequest.jsx';
import { Alerts } from './pages/worker/Alerts.jsx';
import { Home } from './pages/worker/Home.jsx';
import { Income } from './pages/worker/Income.jsx';
import { MyFinId } from './pages/worker/MyFinId.jsx';
import { MyScore } from './pages/worker/MyScore.jsx';

/** Only decides which page to show. The server checks the role again on every request. */
function OnlyFor({ role }) {
  const session = useSession();
  const location = useLocation();
  if (!session) return <Navigate to={`/login/${role}`} replace state={{ from: location.pathname }} />;
  if (session.user.role !== role) return <Navigate to={`/${session.user.role}`} replace />;
  return <Outlet />;
}

/** Someone who is logged in does not need the login pages. */
function OnlyLoggedOut() {
  const session = useSession();
  const { state } = useLocation();
  if (!session) return <Outlet />;
  const home = `/${session.user.role}`;
  return <Navigate to={state?.from?.startsWith(home) ? state.from : home} replace />;
}

export function App() {
  return (
    <Routes>
      <Route index element={<Landing />} />
      <Route element={<OnlyLoggedOut />}>
        <Route path="login" element={<ChooseRole />} />
        <Route path="login/worker" element={<LogIn key="worker" role="worker" />} />
        <Route path="login/lender" element={<LogIn key="lender" role="lender" />} />
        <Route path="signup" element={<ChooseRole signUp />} />
        <Route path="signup/worker" element={<SignUp key="worker" role="worker" />} />
        <Route path="signup/lender" element={<SignUp key="lender" role="lender" />} />
        <Route path="forgot-password" element={<ForgotPassword />} />
      </Route>
      <Route path="reset-password" element={<ResetPassword />} />
      <Route element={<OnlyFor role="worker" />}>
        <Route path="worker" element={<WorkerLayout />}>
          <Route index element={<Home />} />
          <Route path="income" element={<Income />} />
          <Route path="score" element={<MyScore />} />
          <Route path="finid" element={<MyFinId />} />
          <Route path="requests/:id" element={<AccessRequest />} />
          <Route path="alerts" element={<Alerts />} />
          <Route path="account" element={<Account />} />
        </Route>
      </Route>
      <Route element={<OnlyFor role="lender" />}>
        <Route path="lender" element={<LenderLayout />}>
          <Route index element={<Search />} />
          <Route path="requests" element={<Requests />} />
          <Route path="history" element={<History />} />
          <Route path="profiles/:finId" element={<Profile />} />
          <Route path="account" element={<Account />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
