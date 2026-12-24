import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { ApiError } from '../lib/errors.js';

const MINUTE = 60_000;

const limiter = (windowMs, limit, keyGenerator) =>
  rateLimit({
    windowMs,
    limit,
    keyGenerator,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) =>
      next(new ApiError(429, 'TOO_MANY_REQUESTS', 'Too many tries. Please wait a few minutes and try again.')),
  });

const byAccount = (req) => req.user.account.id;
const byIp = (req) => ipKeyGenerator(req.ip);

/** Counts are kept in memory, so they are per server and reset on restart. */
export function createRateLimits() {
  return {
    signUp: limiter(60 * MINUTE, 20, byIp),
    logIn: limiter(15 * MINUTE, 50, byIp),
    // Slows down guessing one person's password from many addresses.
    logInEmail: limiter(15 * MINUTE, 10, (req) => `email:${String(req.body?.email).trim().toLowerCase()}`),
    password: limiter(15 * MINUTE, 10, byIp),
    lookup: limiter(15 * MINUTE, 30, byAccount),
    accessRequest: limiter(60 * MINUTE, 20, byAccount),
  };
}
