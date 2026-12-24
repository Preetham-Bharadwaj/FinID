import { createClient } from '@supabase/supabase-js';
import { ApiError } from '../lib/errors.js';

const serviceDown = () =>
  new ApiError(503, 'AUTH_UNAVAILABLE', 'Login is not available right now. Please try again soon.');

const sessionFrom = (session) => ({
  accessToken: session.access_token,
  refreshToken: session.refresh_token,
  expiresAt: session.expires_at,
});

const RESET_WINDOW_SECONDS = 15 * 60;

/** True if this login came from a password reset link in the last few minutes. Call only on a checked token. */
function isPasswordReset(accessToken) {
  const claims = JSON.parse(Buffer.from(accessToken.split('.')[1], 'base64url').toString());
  const now = Date.now() / 1000;
  return (claims.amr ?? []).some(
    ({ method, timestamp }) =>
      ['recovery', 'otp'].includes(method) && now - timestamp < RESET_WINDOW_SECONDS,
  );
}

/** The only file that talks to Supabase Auth. */
export function createAuthGateway({ supabaseUrl, supabaseAnonKey, supabaseServiceRoleKey, passwordResetUrl }) {
  // A new client each time: supabase-js remembers the last login, and sharing
  // one client would mix up the sessions of different people.
  const client = (key) =>
    createClient(supabaseUrl, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  const admin = () => client(supabaseServiceRoleKey).auth.admin;
  const publicAuth = () => client(supabaseAnonKey).auth;

  return {
    async createUser({ email, password }) {
      // email_confirm: the prototype does not send a confirmation email.
      const { data, error } = await admin().createUser({ email, password, email_confirm: true });
      if (error?.code === 'email_exists') {
        throw new ApiError(409, 'EMAIL_IN_USE', 'An account with this email already exists. Try logging in.');
      }
      if (error?.code === 'weak_password') {
        throw new ApiError(400, 'WEAK_PASSWORD', 'Please choose a stronger password.');
      }
      if (error) throw serviceDown();
      return data.user.id;
    },

    async deleteUser(userId) {
      const { error } = await admin().deleteUser(userId);
      if (error) throw serviceDown();
    },

    async signIn({ email, password }) {
      const { data, error } = await publicAuth().signInWithPassword({ email, password });
      if (error?.code === 'invalid_credentials') return null;
      if (error) throw serviceDown();
      return { userId: data.user.id, email: data.user.email, session: sessionFrom(data.session) };
    },

    async refresh(refreshToken) {
      const { data, error } = await publicAuth().refreshSession({ refresh_token: refreshToken });
      if (error && error.status >= 400 && error.status < 500) return null;
      if (error || !data.session) throw serviceDown();
      return { userId: data.user.id, email: data.user.email, session: sessionFrom(data.session) };
    },

    /** Returns null for a bad, expired or logged-out token. */
    async getUser(accessToken) {
      const { data, error } = await publicAuth().getUser(accessToken);
      if (error && error.status >= 400 && error.status < 500 && error.status !== 429) return null;
      if (error) throw serviceDown();
      return {
        userId: data.user.id,
        email: data.user.email,
        passwordReset: isPasswordReset(accessToken),
      };
    },

    async signOut(accessToken) {
      const { error } = await admin().signOut(accessToken, 'local');
      if (error && !(error.status >= 400 && error.status < 500)) throw serviceDown();
    },

    async sendPasswordReset(email) {
      const { error } = await publicAuth().resetPasswordForEmail(email, { redirectTo: passwordResetUrl });
      if (error) throw serviceDown();
    },

    async setPassword(userId, password) {
      const { error } = await admin().updateUserById(userId, { password });
      if (error?.code === 'weak_password') {
        throw new ApiError(400, 'WEAK_PASSWORD', 'Please choose a stronger password.');
      }
      if (error) throw serviceDown();
    },
  };
}
