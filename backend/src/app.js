import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { loadModel } from './domain/repayment.js';
import { defaultRules } from './domain/rules.js';
import { ApiError } from './lib/errors.js';
import { toIndiaDate } from './lib/dates.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createRateLimits } from './middleware/rateLimits.js';
import { createAuthenticator } from './middleware/requireRole.js';
import { createAuthRoutes } from './routes/auth.js';
import { createLenderRoutes } from './routes/lender.js';
import { createSchemas } from './routes/schemas.js';
import { createWorkerRoutes } from './routes/worker.js';
import { createAccountService, presentAccount } from './services/accounts.js';
import { createConsentService } from './services/consents.js';
import { createLenderService } from './services/lender.js';
import { createProfileService } from './services/profiles.js';
import { createWorkerService } from './services/worker.js';

/** Everything the app needs is passed in, so tests can swap the clock, rules or login provider. */
export function createApp({
  db,
  auth,
  rules = defaultRules,
  model = loadModel(),
  today = () => toIndiaDate(new Date()),
  corsOrigins = [],
  trustProxy = 0,
}) {
  const accounts = createAccountService({ db, auth });
  const profiles = createProfileService({ db, rules, today, model });
  const consents = createConsentService({ db, profiles, today });
  const worker = createWorkerService({ db, profiles, rules, today });
  const lender = createLenderService({ db, profiles, consents });
  const { authenticate, requireRole } = createAuthenticator({ auth, accounts });
  const schemas = createSchemas(today);
  const limits = createRateLimits();

  const app = express();
  app.set('trust proxy', trustProxy);
  app.use(helmet());
  app.use(cors({ origin: corsOrigins }));
  app.use(express.json({ limit: '20kb' }));
  // Personal data must not be kept by browsers or proxies.
  app.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', async (req, res) => {
    const databaseUp = await db.query('select 1').then(() => true, () => false);
    res.status(databaseUp ? 200 : 503).json({ status: databaseUp ? 'ok' : 'database_unavailable' });
  });
  app.get('/api/me', authenticate, (req, res) => {
    res.json({ user: presentAccount(req.user.account, req.user.email) });
  });
  app.use('/api/auth', createAuthRoutes({ auth, accounts, schemas, limits, authenticate }));
  app.use('/api/worker', requireRole('worker'), createWorkerRoutes({ worker, consents, schemas }));
  app.use('/api/lender', requireRole('lender'), createLenderRoutes({ lender, consents, schemas, limits }));

  app.use(() => {
    throw new ApiError(404, 'NOT_FOUND', 'This address does not exist.');
  });
  app.use(errorHandler);
  return app;
}
