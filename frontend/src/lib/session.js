// The logged-in user and tokens. Kept in localStorage so people stay logged in.
const KEY = 'finid.session';
const listeners = new Set();
let current = read();

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

const notify = () => listeners.forEach((listener) => listener());

// Another tab logged in, logged out or renewed the login.
window.addEventListener('storage', (event) => {
  if (event.key === KEY || event.key === null) {
    current = read();
    notify();
  }
});

export const getSession = () => current;

export function setSession(session) {
  current = session;
  if (session) localStorage.setItem(KEY, JSON.stringify(session));
  else localStorage.removeItem(KEY);
  notify();
}

/** Picks up a login that another tab may have just renewed. */
export function reloadSession() {
  current = read();
  return current;
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
