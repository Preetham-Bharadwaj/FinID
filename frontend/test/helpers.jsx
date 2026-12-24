import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { App } from '../src/App.jsx';
import { queryClient } from '../src/lib/queryClient.js';
import { setSession } from '../src/lib/session.js';

/** Stands in for the server: { 'GET /worker/dashboard': body } or a function of the request. */
export function mockApi(routes) {
  const calls = [];
  vi.stubGlobal('fetch', async (url, { method, headers, body }) => {
    const call = { key: `${method} ${url.replace(/^\/api/, '')}`, headers, body: body && JSON.parse(body) };
    calls.push(call);
    const route = routes[call.key] ?? { status: 404, body: { error: { code: 'NOT_FOUND', message: 'Not found.' } } };
    const answer = typeof route === 'function' ? route(call) : route;
    const { status, body: data } = answer.status >= 200 && 'body' in answer ? answer : { status: 200, body: answer };
    return new Response(JSON.stringify(data), { status });
  });
  return calls;
}

export const failure = (status, code, message) => ({ status, body: { error: { code, message } } });

export function openApp(path, role) {
  if (role) {
    setSession({
      user: { id: role, role, fullName: 'Ravi Kumar', email: 'ravi@example.com', organisationName: 'Demo Finance' },
      accessToken: 'token-1',
      refreshToken: 'refresh-1',
    });
  }
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}><App /></MemoryRouter>
    </QueryClientProvider>,
  );
}

const months = (amounts) =>
  amounts.map((amount, i) => ({ month: `2026-0${i + 4}`, amount, workDays: amount === null ? null : 20 }));

export const dashboard = {
  profile: { finId: 'FIN-7K4P', fullName: 'Ravi Kumar', city: 'Bengaluru', workType: 'Delivery partner' },
  score: {
    status: 'available', value: 730, min: 300, max: 900, category: 'Good', calculatedOn: '2026-10-05', rulesVersion: 'demo-1',
    levels: [{ min: 300, label: 'Building' }, { min: 500, label: 'Fair' }, { min: 650, label: 'Good' }, { min: 750, label: 'Strong' }],
    change: { points: 6, since: '2026-09-01' }, note: '',
  },
  income: {
    status: 'available', months: months([18000, null, 20000, 21000, 19000, 22000]), monthsWithData: 5, average: 20000,
    lowest: { month: '2026-04', amount: 18000 }, highest: { month: '2026-09', amount: 22000 },
    currentMonth: { month: '2026-10', amountSoFar: null }, provenance: ['simulated'],
  },
  consistency: { label: 'Consistent', explanation: '' },
  suggestions: [{ id: 'work_more_days', title: 'Work more days when you can', text: 'Regular work can help your score.' }],
  alerts: { unread: 0, latest: [] },
  asOf: '2026-10-05',
};

export const emptyDashboard = {
  ...dashboard,
  score: { status: 'unavailable', reason: 'insufficient_data' },
  income: { ...dashboard.income, months: months([null, null, null, null, null, null]), monthsWithData: 0, average: null, lowest: null, highest: null, provenance: [] },
  consistency: { label: 'Not enough data', explanation: '' },
};

export const noAlerts = { alerts: [], unread: 0 };
