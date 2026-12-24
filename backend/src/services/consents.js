import { ApiError, notFound } from '../lib/errors.js';

export const ACCESS_DAYS = 30;
const REQUEST_DAYS = 30;

export const STATUS_SQL = `case when c.status in ('pending', 'granted') and c.expires_at <= now()
  then 'expired' else c.status end`;

const recordEvent = (tx, { actorId, workerId, consentId, event }) =>
  tx.query('insert into access_events (actor_id, worker_id, consent_id, event) values ($1, $2, $3, $4)', [
    actorId,
    workerId,
    consentId,
    event,
  ]);

export function createConsentService({ db, profiles, today }) {
  async function decide(workerId, consentId, status, scopes) {
    await db.transaction(async (tx) => {
      const { rows } = await tx.query(
        `select c.*, c.expires_at <= now() as lapsed from consents c
         where id = $1 and worker_id = $2 for update`,
        [consentId, workerId],
      );
      const consent = rows[0];
      if (!consent) throw notFound('We could not find that request.');
      if (consent.status !== 'pending' || consent.lapsed) {
        throw new ApiError(409, 'REQUEST_CLOSED', 'This request was already answered or has expired.');
      }

      if (status === 'granted') {
        if (!scopes.every((scope) => consent.requested_scopes.includes(scope))) {
          throw new ApiError(400, 'INVALID_SCOPE', 'You can only allow what the lender asked for.');
        }
        await tx.query(
          `update consents set status = 'replaced' where lender_id = $1 and finid = $2 and status = 'granted'`,
          [consent.lender_id, consent.finid],
        );
        await tx.query(
          `update consents set status = 'granted', granted_scopes = $2, decided_at = now(),
             expires_at = now() + make_interval(days => $3) where id = $1`,
          [consentId, scopes, ACCESS_DAYS],
        );
      } else {
        await tx.query(`update consents set status = 'declined', decided_at = now() where id = $1`, [consentId]);
      }
      await recordEvent(tx, {
        actorId: workerId,
        workerId,
        consentId,
        event: status === 'granted' ? 'access_granted' : 'access_declined',
      });
    });
  }

  return {
    recordEvent,

    /** The single check that decides whether a lender may see a profile right now. */
    async findActiveGrant(source, lenderId, finId, { lock = false } = {}) {
      const { rows } = await source.query(
        `select c.id, c.worker_id, c.granted_scopes, c.expires_at
         from consents c join accounts a on a.id = c.worker_id
         where c.lender_id = $1 and c.finid = $2 and c.status = 'granted'
           and c.expires_at > now() and a.status = 'active'
         ${lock ? 'for share of c' : ''}`,
        [lenderId, finId],
      );
      return rows[0] ?? null;
    },

    async hasPendingRequest(lenderId, finId) {
      const { rows } = await db.query(
        `select 1 from consents where lender_id = $1 and finid = $2 and status = 'pending' and expires_at > now()`,
        [lenderId, finId],
      );
      return rows.length > 0;
    },

    /** Gives the same answer whether or not the FinID exists. */
    async requestAccess(lender, finId, scopes) {
      await db.transaction(async (tx) => {
        await tx.query(
          `delete from consents where lender_id = $1 and finid = $2 and status = 'pending' and expires_at <= now()`,
          [lender.id, finId],
        );
        const { rows } = await tx.query(
          `insert into consents (lender_id, worker_id, finid, requested_scopes, expires_at)
           values ($1, (select w.account_id from worker_profiles w join accounts a on a.id = w.account_id
                        where w.finid = $2 and a.status = 'active'),
             $2, $3, now() + make_interval(days => $4))
           on conflict (lender_id, finid) where status = 'pending' do nothing
           returning id, worker_id`,
          [lender.id, finId, scopes, REQUEST_DAYS],
        );
        const consent = rows[0];
        if (!consent) return; // Already waiting for an answer.

        await recordEvent(tx, {
          actorId: lender.id,
          workerId: consent.worker_id,
          consentId: consent.id,
          event: 'access_requested',
        });
        if (consent.worker_id) {
          await profiles.addAlert(tx, consent.worker_id, {
            type: 'access_request',
            title: 'A lender wants to see your profile',
            message: `${lender.organisationName} sent a request.`,
            eventOn: today(),
            relatedId: consent.id,
            key: `access_request:${consent.id}`,
          });
        }
      });
    },

    async listForWorker(workerId) {
      const { rows } = await db.query(
        `select c.*, ${STATUS_SQL} as current_status, a.full_name as lender_name,
           l.organisation_name, l.verified
         from consents c
         join lender_profiles l on l.account_id = c.lender_id
         join accounts a on a.id = c.lender_id
         where c.worker_id = $1 order by c.requested_at desc limit 100`,
        [workerId],
      );
      return rows.map((row) => ({
        id: row.id,
        status: row.current_status,
        lender: {
          name: row.lender_name,
          organisationName: row.organisation_name,
          verified: row.verified,
        },
        requestedScopes: row.requested_scopes,
        grantedScopes: row.granted_scopes ?? [],
        requestedAt: row.requested_at,
        decidedAt: row.decided_at,
        accessEndsAt: row.current_status === 'granted' ? row.expires_at : null,
        revokedAt: row.revoked_at,
      }));
    },

    grant: (workerId, consentId, scopes) => decide(workerId, consentId, 'granted', scopes),
    decline: (workerId, consentId) => decide(workerId, consentId, 'declined'),

    async revoke(workerId, consentId) {
      await db.transaction(async (tx) => {
        const { rows } = await tx.query(
          `update consents set status = 'revoked', revoked_at = now()
           where id = $1 and worker_id = $2 and status = 'granted' returning id`,
          [consentId, workerId],
        );
        if (!rows.length) throw notFound('This lender does not have access.');
        await recordEvent(tx, { actorId: workerId, workerId, consentId, event: 'access_revoked' });
      });
    },
  };
}
