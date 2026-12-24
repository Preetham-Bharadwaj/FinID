import { z } from 'zod';
import { SCOPES } from '../domain/scopes.js';
import { FINID_PATTERN } from '../lib/finid.js';

const text = (label, max) =>
  z.string({ error: `${label} is required.` }).trim().min(1, `${label} is required.`).max(max, `${label} is too long.`);

const email = z
  .string({ error: 'Email is required.' })
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address.'));

const newPassword = z
  .string({ error: 'Password is required.' })
  .min(8, 'Use at least 8 characters.')
  .max(72, 'Use 72 characters or fewer.');

const password = z.string({ error: 'Password is required.' }).min(1, 'Password is required.').max(200);

export const finId = z
  .string({ error: 'Enter a FinID like FIN-7K4P.' })
  .trim()
  .toUpperCase()
  .regex(FINID_PATTERN, 'Enter a FinID like FIN-7K4P.');

const scopes = z
  .array(z.enum(SCOPES), { error: 'Choose at least one type of information.' })
  .min(1, 'Choose at least one type of information.')
  .transform((list) => [...new Set(list)]);

/** Schemas that check dates need to know what day it is. */
export function createSchemas(today) {
  const pastDate = (label) =>
    z.iso
      .date(`${label} must be a real date.`)
      .refine((date) => date <= today(), `${label} cannot be in the future.`)
      .refine((date) => date >= '1950-01-01', `${label} is too far in the past.`);

  const worker = {
    fullName: text('Full name', 100),
    city: text('City', 80),
    workType: text('Type of work', 80),
    workStartedOn: pastDate('Start date').optional(),
  };

  // strictObject: unknown fields such as "role" are refused, not ignored.
  return {
    registerWorker: z.strictObject({ email, password: newPassword, ...worker }),
    registerLender: z.strictObject({
      email,
      password: newPassword,
      fullName: text('Full name', 100),
      organisationName: text('Organisation name', 120),
    }),
    logIn: z.strictObject({ email, password, role: z.enum(['worker', 'lender']) }),
    refresh: z.strictObject({ refreshToken: z.string().min(1).max(4096) }),
    forgotPassword: z.strictObject({ email }),
    resetPassword: z.strictObject({ newPassword }),
    changePassword: z.strictObject({ currentPassword: password, newPassword }),
    updateProfile: z
      .strictObject(worker)
      .partial()
      .refine((value) => Object.keys(value).length > 0, 'Change at least one field.'),
    incomeQuery: z.object({
      months: z.enum(['3', '6'], { error: 'Choose 3 or 6 months.' }).default('6').transform(Number),
    }),
    addIncome: z.strictObject({
      amount: z
        .number({ error: 'Enter an amount.' })
        .positive('Enter an amount above zero.')
        .max(10_000_000, 'This amount is too large.')
        .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, 'Use at most 2 decimal places.'),
      receivedOn: pastDate('Date'),
      source: text('Source', 80),
    }),
    addWorkDay: z.strictObject({ workDate: pastDate('Date'), category: text('Type of work', 80) }),
    alertsQuery: z.object({ unread: z.enum(['true', 'false']).default('false').transform((v) => v === 'true') }),
    id: z.object({ id: z.uuid('This link is not valid.') }),
    grant: z.strictObject({ scopes }),
    finId: z.strictObject({ finId }),
    requestAccess: z.strictObject({ finId, scopes }),
    requestsQuery: z.object({
      status: z.enum(['pending', 'granted', 'declined', 'revoked', 'expired', 'replaced']).optional(),
    }),
    evaluationsQuery: z.object({
      search: z.string().trim().max(100).optional().transform((value) => value || undefined),
      risk: z.enum(['Low', 'Medium', 'High']).optional(),
      limit: z.coerce.number().int().min(1).max(100).default(20),
      offset: z.coerce.number().int().min(0).max(100_000).default(0),
    }),
  };
}
