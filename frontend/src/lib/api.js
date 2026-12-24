import { getSession, reloadSession, setSession } from './session.js';

const BASE = import.meta.env.VITE_API_URL ?? '';

export class ApiError extends Error {
  constructor(status, { code, message, fields } = {}) {
    super(message ?? 'Something went wrong. Please try again.');
    this.status = status;
    this.code = code ?? 'UNKNOWN';
    this.fields = fields ?? {};
  }
}

async function send(path, { method = 'GET', body, token } = {}) {
  let response;
  try {
    response = await fetch(`${BASE}/api${path}`, {
      method,
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, {
      code: 'OFFLINE',
      message: "We can't reach FinID. Check your internet and try again.",
    });
  }
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, data?.error);
  return data;
}

const sessionFrom = ({ user, session }) => ({
  user,
  accessToken: session.accessToken,
  refreshToken: session.refreshToken,
});

let renewing = null;

/** Renews the login once, even if several requests fail at the same moment or in two tabs. */
function renew(oldToken) {
  const work = async () => {
    const session = reloadSession();
    if (!session) throw new ApiError(401, { code: 'NOT_LOGGED_IN' });
    if (session.accessToken !== oldToken) return session;
    const renewed = sessionFrom(
      await send('/auth/refresh', { method: 'POST', body: { refreshToken: session.refreshToken } }),
    );
    setSession(renewed);
    return renewed;
  };
  renewing ??= (navigator.locks ? navigator.locks.request('finid-renew', work) : work()).finally(() => {
    renewing = null;
  });
  return renewing;
}

/** For pages that need a login. */
export async function api(path, options = {}) {
  const session = getSession();
  if (!session) throw new ApiError(401, { code: 'NOT_LOGGED_IN', message: 'Please log in to continue.' });
  try {
    return await send(path, { ...options, token: session.accessToken });
  } catch (error) {
    if (error.status !== 401) throw error;
  }
  try {
    const renewed = await renew(session.accessToken);
    return await send(path, { ...options, token: renewed.accessToken });
  } catch (error) {
    if (error.status === 401 || error.code === 'ACCOUNT_NOT_ACTIVE') setSession(null);
    throw error;
  }
}

export const post = (path, body) => api(path, { method: 'POST', body });

const openSession = async (path, body) => {
  const session = sessionFrom(await send(path, { method: 'POST', body }));
  setSession(session);
  return session.user;
};

export const auth = {
  logIn: (body) => openSession('/auth/login', body),
  register: (role, body) => openSession(`/auth/register/${role}`, body),
  forgotPassword: (email) => send('/auth/forgot-password', { method: 'POST', body: { email } }),
  resetPassword: (token, newPassword) =>
    send('/auth/reset-password', { method: 'POST', body: { newPassword }, token }),
  /** The server ends every old login, so this device continues with a new one. */
  async changePassword(values) {
    setSession(sessionFrom(await post('/auth/change-password', values)));
  },
  async logOut() {
    const session = getSession();
    setSession(null);
    // The person is logged out here even if the server cannot be reached.
    if (session) await send('/auth/logout', { method: 'POST', token: session.accessToken }).catch(() => {});
  },
};
