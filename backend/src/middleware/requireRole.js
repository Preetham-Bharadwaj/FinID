import { ApiError } from '../lib/errors.js';

const notLoggedIn = () => new ApiError(401, 'NOT_LOGGED_IN', 'Please log in to continue.');

/** Checks the token with Supabase, then loads the account from our own database. */
export function createAuthenticator({ auth, accounts }) {
  async function authenticate(req, res, next) {
    const token = /^Bearer (\S+)$/i.exec(req.get('authorization') ?? '')?.[1];
    if (!token) throw notLoggedIn();
    const user = await auth.getUser(token);
    if (!user) throw notLoggedIn();
    const account = await accounts.getAccount(user.userId);
    if (!account || account.status !== 'active') {
      throw new ApiError(403, 'ACCOUNT_NOT_ACTIVE', 'This account cannot be used.');
    }
    req.user = { ...user, token, account };
    next();
  }

  const requireRole = (role) => [
    authenticate,
    (req, res, next) => {
      if (req.user.account.role !== role) {
        throw new ApiError(403, 'WRONG_ROLE', `This page is for ${role}s only.`);
      }
      next();
    },
  ];

  return { authenticate, requireRole };
}
