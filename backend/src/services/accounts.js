import { ApiError } from '../lib/errors.js';
import { generateFinId } from '../lib/finid.js';

const MAX_FINID_ATTEMPTS = 10;

export function createAccountService({ db, auth }) {
  /** Creates the login first, then the profile. If the profile fails, the login is removed again. */
  async function register({ email, password }, saveProfile) {
    const userId = await auth.createUser({ email, password });
    try {
      await db.transaction((tx) => saveProfile(tx, userId));
    } catch (error) {
      await auth.deleteUser(userId).catch(() => {
        console.error('Could not remove an unfinished account:', userId);
      });
      throw error;
    }
    return userId;
  }

  async function insertWorkerProfile(tx, userId, { city, workType, workStartedOn }) {
    // The database decides uniqueness, so two sign-ups at once cannot share a FinID.
    for (let attempt = 0; attempt < MAX_FINID_ATTEMPTS; attempt += 1) {
      const { rows } = await tx.query(
        `insert into worker_profiles (account_id, finid, city, work_type, work_started_on)
         values ($1, $2, $3, $4, $5)
         on conflict (finid) do nothing returning finid`,
        [userId, generateFinId(), city, workType, workStartedOn ?? null],
      );
      if (rows.length) return;
    }
    throw new ApiError(503, 'FINID_UNAVAILABLE', 'We could not create a FinID. Please try again.');
  }

  return {
    registerWorker: (input) =>
      register(input, async (tx, userId) => {
        await tx.query(`insert into accounts (id, role, full_name) values ($1, 'worker', $2)`, [
          userId,
          input.fullName,
        ]);
        await insertWorkerProfile(tx, userId, input);
      }),

    registerLender: (input) =>
      register(input, async (tx, userId) => {
        await tx.query(`insert into accounts (id, role, full_name) values ($1, 'lender', $2)`, [
          userId,
          input.fullName,
        ]);
        await tx.query('insert into lender_profiles (account_id, organisation_name) values ($1, $2)', [
          userId,
          input.organisationName,
        ]);
      }),

    /** The role always comes from here, never from the browser. */
    async getAccount(userId) {
      const { rows } = await db.query(
        `select a.id, a.role, a.full_name, a.status, w.finid, l.organisation_name
         from accounts a
         left join worker_profiles w on w.account_id = a.id
         left join lender_profiles l on l.account_id = a.id
         where a.id = $1`,
        [userId],
      );
      return rows[0] ?? null;
    },
  };
}

export function presentAccount(account, email) {
  return {
    id: account.id,
    role: account.role,
    fullName: account.full_name,
    email,
    ...(account.role === 'worker'
      ? { finId: account.finid }
      : { organisationName: account.organisation_name }),
  };
}
