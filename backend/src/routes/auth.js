import { Router } from 'express';
import { ApiError } from '../lib/errors.js';
import { presentAccount } from '../services/accounts.js';

export function createAuthRoutes({ auth, accounts, schemas, limits, authenticate }) {
  const router = Router();

  const respondWithSession = async (res, status, signedIn) => {
    const account = await accounts.getAccount(signedIn.userId);
    if (!account || account.status !== 'active') {
      await auth.signOut(signedIn.session.accessToken).catch(() => {});
      throw new ApiError(403, 'ACCOUNT_NOT_ACTIVE', 'This account cannot be used.');
    }
    res.status(status).json({ user: presentAccount(account, signedIn.email), session: signedIn.session });
  };

  const register = (schema, create) => async (req, res) => {
    const input = schema.parse(req.body);
    await create(input);
    const signedIn = await auth.signIn(input);
    if (!signedIn) throw new ApiError(503, 'AUTH_UNAVAILABLE', 'Your account is ready. Please log in.');
    await respondWithSession(res, 201, signedIn);
  };

  // Which address you sign up at decides the role. It cannot be sent in the form.
  router.post('/register/worker', limits.signUp, register(schemas.registerWorker, accounts.registerWorker));
  router.post('/register/lender', limits.signUp, register(schemas.registerLender, accounts.registerLender));

  router.post('/login', limits.logIn, limits.logInEmail, async (req, res) => {
    const { role, ...credentials } = schemas.logIn.parse(req.body);
    const signedIn = await auth.signIn(credentials);
    if (!signedIn) {
      throw new ApiError(401, 'INVALID_LOGIN', 'Email or password is incorrect. Please try again.');
    }
    // Only reached with the right password, so this tells a stranger nothing.
    const account = await accounts.getAccount(signedIn.userId);
    if (account && account.role !== role) {
      await auth.signOut(signedIn.session.accessToken).catch(() => {});
      throw new ApiError(403, 'WRONG_ROLE', `This is a ${account.role} account. Please use the ${account.role} login.`);
    }
    await respondWithSession(res, 200, signedIn);
  });

  router.post('/refresh', limits.logIn, async (req, res) => {
    const { refreshToken } = schemas.refresh.parse(req.body);
    const signedIn = await auth.refresh(refreshToken);
    if (!signedIn) throw new ApiError(401, 'SESSION_EXPIRED', 'Your session has ended. Please log in again.');
    await respondWithSession(res, 200, signedIn);
  });

  router.post('/logout', authenticate, async (req, res) => {
    await auth.signOut(req.user.token);
    res.status(204).end();
  });

  router.post('/forgot-password', limits.password, async (req, res) => {
    const { email } = schemas.forgotPassword.parse(req.body);
    // Same answer whether or not the email has an account.
    await auth.sendPasswordReset(email).catch(() => console.error('Password reset email could not be sent.'));
    res.status(202).json({ message: 'If this email has an account, we have sent a link to reset the password.' });
  });

  // Uses the short-lived token from the link in the reset email.
  router.post('/reset-password', limits.password, authenticate, async (req, res) => {
    const { newPassword } = schemas.resetPassword.parse(req.body);
    // An ordinary login must use change-password, which asks for the current one.
    if (!req.user.passwordReset) {
      throw new ApiError(403, 'RESET_LINK_EXPIRED', 'This link has expired. Please ask for a new one.');
    }
    await auth.setPassword(req.user.userId, newPassword);
    await auth.signOut(req.user.token);
    res.status(204).end();
  });

  router.post('/change-password', limits.password, authenticate, async (req, res) => {
    const { currentPassword, newPassword } = schemas.changePassword.parse(req.body);
    const signedIn = await auth.signIn({ email: req.user.email, password: currentPassword });
    if (!signedIn) {
      throw new ApiError(400, 'INVALID_INPUT', 'Please check the highlighted fields.', {
        currentPassword: 'This is not your current password.',
      });
    }
    await auth.setPassword(req.user.userId, newPassword);
    // Supabase has now ended every login of this person. Start a new one for the device in use.
    const renewed = await auth.signIn({ email: req.user.email, password: newPassword });
    if (!renewed) throw new ApiError(503, 'AUTH_UNAVAILABLE', 'Your password is changed. Please log in again.');
    await respondWithSession(res, 200, renewed);
  });

  return router;
}
