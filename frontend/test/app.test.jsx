import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { getSession } from '../src/lib/session.js';
import { dashboard, emptyDashboard, failure, mockApi, noAlerts, openApp } from './helpers.jsx';

const home = (body) => ({ 'GET /worker/dashboard': body, 'GET /worker/alerts?unread=true': noAlerts });

test('landing page leads to a separate login for workers and lenders', async () => {
  mockApi({});
  openApp('/');
  await userEvent.click(screen.getByRole('link', { name: 'Log in' }));
  expect(screen.getByRole('link', { name: /I'm a worker/ })).toHaveAttribute('href', '/login/worker');
  expect(screen.getByRole('link', { name: /I'm a lender/ })).toHaveAttribute('href', '/login/lender');
});

test('a wrong password is explained and the email stays typed', async () => {
  mockApi({ 'POST /auth/login': failure(401, 'WRONG_LOGIN', 'Email or password is incorrect. Please try again.') });
  openApp('/login/worker');
  await userEvent.type(screen.getByLabelText('Email'), 'ravi@example.com');
  await userEvent.type(screen.getByLabelText('Password'), 'wrong-one');
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect');
  expect(screen.getByLabelText('Email')).toHaveValue('ravi@example.com');
});

test('logging in opens the page the person first asked for', async () => {
  mockApi({
    ...home(dashboard),
    'POST /auth/login': { user: { id: 'w', role: 'worker', fullName: 'Ravi Kumar' }, session: { accessToken: 'a', refreshToken: 'r' } },
    'GET /worker/alerts': noAlerts,
  });
  openApp('/worker/alerts');
  await userEvent.type(await screen.findByLabelText('Email'), 'ravi@example.com');
  await userEvent.type(screen.getByLabelText('Password'), 'right-password');
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
  expect(await screen.findByRole('heading', { name: 'Alerts', level: 1 })).toBeInTheDocument();
});

test('home shows the FinID, score, money and demo label', async () => {
  mockApi(home(dashboard));
  openApp('/worker', 'worker');
  expect(await screen.findByText('FIN-7K4P')).toBeInTheDocument();
  expect(screen.getByText('730')).toBeInTheDocument();
  expect(screen.getByText('Up 6 points')).toBeInTheDocument();
  expect(screen.getByText('Demo data')).toBeInTheDocument();
  expect(screen.getByText('Steady')).toBeInTheDocument();
});

test('a new worker sees what to do next, not zeros', async () => {
  mockApi(home(emptyDashboard));
  openApp('/worker', 'worker');
  expect(await screen.findByText(/Your score isn't ready yet/)).toBeInTheDocument();
  expect(screen.getByText(/Tap “Add money earned”/)).toBeInTheDocument();
  expect(screen.queryByText(/₹0/)).not.toBeInTheDocument();
});

test('a page that cannot load offers to try again', async () => {
  let broken = true;
  mockApi({ ...home(dashboard), 'GET /worker/dashboard': () => (broken ? failure(400, 'X', 'This did not load.') : dashboard) });
  openApp('/worker', 'worker');
  expect(await screen.findByText('This did not load.')).toBeInTheDocument();
  broken = false;
  await userEvent.click(screen.getByRole('button', { name: /try again/i }));
  expect(await screen.findByText('FIN-7K4P')).toBeInTheDocument();
});

test('"I worked today" saves the day once, and says so if it was already saved', async () => {
  let saved = false;
  const calls = mockApi({
    ...home(dashboard),
    'POST /worker/work-days': () => {
      if (saved) return failure(409, 'ALREADY_ADDED', 'Already added.');
      saved = true;
      return { status: 201, body: { id: '1' } };
    },
  });
  openApp('/worker', 'worker');
  const button = await screen.findByRole('button', { name: 'I worked today' });
  await userEvent.click(button);
  expect(await screen.findByText('Today is added to your work days.')).toBeInTheDocument();
  await userEvent.click(button);
  expect(await screen.findByText('Today is already added.')).toBeInTheDocument();
  expect(calls.find((c) => c.key === 'POST /worker/work-days').body.category).toBe('Delivery partner');
});

const request = {
  id: 'r1', status: 'pending', requestedAt: '2026-10-05T05:00:00Z', requestedScopes: ['income', 'score'],
  lender: { name: 'Anita Rao', organisationName: 'Demo Finance Co.', verified: false },
};

test('a worker can share only part of what a lender asked for', async () => {
  const calls = mockApi({
    'GET /worker/alerts?unread=true': noAlerts,
    'GET /worker/profile': { ...dashboard.profile, workStartedOn: null, memberSince: '2026-01-01' },
    'GET /worker/access': { requests: [request] },
    'POST /worker/access/r1/allow': { ...request, status: 'granted' },
  });
  openApp('/worker/requests/r1', 'worker');
  expect(await screen.findByText(/We have not checked this lender/)).toBeInTheDocument();
  await userEvent.click(screen.getByLabelText('Money I earned'));
  await userEvent.click(screen.getByRole('button', { name: 'Yes, allow' }));
  await waitFor(() => expect(calls.find((c) => c.key === 'POST /worker/access/r1/allow')?.body).toEqual({ scopes: ['score'] }));
});

const profile = {
  identity: { finId: 'FIN-7K4P', fullName: 'Ravi Kumar', city: 'Bengaluru', workType: 'Delivery partner' },
  access: { endsAt: '2026-11-04T00:00:00Z' },
  score: dashboard.score,
  risk: { status: 'available', level: 'Low' },
  income: { status: 'not_shared' }, work: { status: 'not_shared' }, payments: { status: 'not_shared' },
  repaymentEstimate: { status: 'available', percent: 89, note: 'Demo model.' },
  loanSuggestion: { status: 'unavailable', reason: 'insufficient_data' },
};

test('a lender must ask first when the worker has not allowed access', async () => {
  const calls = mockApi({
    'GET /lender/recent': { profiles: [] },
    'POST /lender/search': { access: 'required', finId: 'FIN-7K4P' },
    'POST /lender/requests': { status: 201, body: { access: 'pending', finId: 'FIN-7K4P' } },
  });
  openApp('/lender', 'lender');
  await userEvent.type(screen.getByLabelText('FinID'), 'fin 7k4p');
  await userEvent.click(screen.getByRole('button', { name: 'Search' }));
  await userEvent.click(await screen.findByRole('button', { name: 'Send request' }));
  expect(await screen.findByText('Waiting for the worker')).toBeInTheDocument();
  expect(calls.find((c) => c.key === 'POST /lender/search').body).toEqual({ finId: 'FIN-7K4P' });
});

test('score, risk and estimate are separate, and unshared parts say so', async () => {
  mockApi({ 'GET /lender/profiles/FIN-7K4P': profile });
  openApp('/lender/profiles/FIN-7K4P', 'lender');
  const panel = async (name) => within((await screen.findByRole('heading', { name })).closest('section'));
  expect((await panel('FinID score')).getByText('730')).toBeInTheDocument();
  expect((await panel('Risk level')).getAllByText('Low').length).toBeGreaterThan(0);
  expect((await panel('Repayment estimate')).getByText('89%')).toBeInTheDocument();
  expect((await panel('Income, last 6 months')).getByText('Not shared by the worker')).toBeInTheDocument();
});

test('a closed profile shows no old figures', async () => {
  mockApi({ 'GET /lender/profiles/FIN-7K4P': failure(403, 'CONSENT_REQUIRED', 'Permission needed.') });
  openApp('/lender/profiles/FIN-7K4P', 'lender');
  expect(await screen.findByText("You can't open this profile")).toBeInTheDocument();
  expect(screen.queryByText('730')).not.toBeInTheDocument();
});

test('an expired login is renewed once and the page still opens', async () => {
  const calls = mockApi({
    'GET /worker/dashboard': ({ headers }) =>
      headers.Authorization === 'Bearer token-2' ? dashboard : failure(401, 'NOT_LOGGED_IN', 'Log in.'),
    'GET /worker/alerts?unread=true': ({ headers }) =>
      headers.Authorization === 'Bearer token-2' ? noAlerts : failure(401, 'NOT_LOGGED_IN', 'Log in.'),
    'POST /auth/refresh': { user: { id: 'worker', role: 'worker', fullName: 'Ravi Kumar' }, session: { accessToken: 'token-2', refreshToken: 'refresh-2' } },
  });
  openApp('/worker', 'worker');
  expect(await screen.findByText('FIN-7K4P')).toBeInTheDocument();
  expect(calls.filter((c) => c.key === 'POST /auth/refresh')).toHaveLength(1);
  expect(getSession().refreshToken).toBe('refresh-2');
});

test('a login that cannot be renewed goes back to the login page', async () => {
  mockApi({ 'POST /auth/refresh': failure(401, 'NOT_LOGGED_IN', 'Log in.'), 'GET /worker/dashboard': failure(401, 'NOT_LOGGED_IN', 'Log in.'), 'GET /worker/alerts?unread=true': failure(401, 'NOT_LOGGED_IN', 'Log in.') });
  openApp('/worker', 'worker');
  expect(await screen.findByRole('heading', { name: 'Worker login' })).toBeInTheDocument();
});

test('a lender cannot open the worker pages', async () => {
  mockApi({ 'GET /lender/recent': { profiles: [] } });
  openApp('/worker', 'lender');
  expect(await screen.findByRole('heading', { name: 'Look up a FinID' })).toBeInTheDocument();
});
