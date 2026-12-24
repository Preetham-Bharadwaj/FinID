import { QueryClient } from '@tanstack/react-query';
import { getSession, subscribe } from './session.js';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      // Retry only when the connection or server failed, not when the answer was "no".
      retry: (count, error) => count < 2 && (error.status === 0 || error.status >= 500),
    },
  },
});

// Never leave one person's data in memory for the next person on a shared phone.
let userId = getSession()?.user.id;
subscribe(() => {
  const next = getSession()?.user.id;
  if (next !== userId) queryClient.clear();
  userId = next;
});
