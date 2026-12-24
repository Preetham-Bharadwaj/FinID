import { applyScopes, limitSummary, summariseForEvaluation } from '../domain/scopes.js';
import { ApiError } from '../lib/errors.js';
import { STATUS_SQL } from './consents.js';

// One message for "no such FinID", "not allowed", "declined", "stopped" and "expired".
const consentRequired = () =>
  new ApiError(403, 'CONSENT_REQUIRED', "You need the worker's permission to see this profile.");

const presentRequest = (row) => ({
  id: row.id,
  finId: row.finid,
  // The name is only sent while access is active.
  fullName: row.current_status === 'granted' ? row.full_name : null,
  status: row.current_status,
  requestedScopes: row.requested_scopes,
  grantedScopes: row.current_status === 'granted' ? row.granted_scopes : [],
  requestedAt: row.requested_at,
  accessEndsAt: row.current_status === 'granted' ? row.expires_at : null,
  lastViewedAt: row.last_viewed_at,
});

const REQUESTS_SQL = `
  select c.*, ${STATUS_SQL} as current_status, a.full_name,
    (select max(e.created_at) from access_events e
     where e.consent_id = c.id and e.actor_id = c.lender_id and e.event = 'profile_viewed') as last_viewed_at
  from consents c left join accounts a on a.id = c.worker_id
  where c.lender_id = $1`;

/** Every query here is limited to the logged-in lender's own id. */
export function createLenderService({ db, profiles, consents }) {
  /**
   * Checks permission, builds the figures, then checks again while holding a
   * lock. If the worker stops sharing in between, nothing is returned.
   */
  async function readProfile(lenderId, finId, event, finish) {
    const first = await consents.findActiveGrant(db, lenderId, finId);
    if (!first) throw consentRequired();
    const overview = await profiles.getOverview(first.worker_id);

    return db.transaction(async (tx) => {
      const grant = await consents.findActiveGrant(tx, lenderId, finId, { lock: true });
      if (!grant) throw consentRequired();
      const { rows } = await tx.query(
        `select a.full_name, w.finid, w.city, w.work_type
         from accounts a join worker_profiles w on w.account_id = a.id where a.id = $1`,
        [grant.worker_id],
      );
      await consents.recordEvent(tx, {
        actorId: lenderId,
        workerId: grant.worker_id,
        consentId: grant.id,
        event,
      });
      return finish(tx, { grant, person: rows[0], view: applyScopes(overview, grant.granted_scopes) });
    });
  }

  return {
    async search(lenderId, finId) {
      if (await consents.findActiveGrant(db, lenderId, finId)) return { finId, access: 'granted' };
      const pending = await consents.hasPendingRequest(lenderId, finId);
      return { finId, access: pending ? 'pending' : 'required' };
    },

    getProfile: (lenderId, finId) =>
      readProfile(lenderId, finId, 'profile_viewed', (tx, { grant, person, view }) => ({
        identity: {
          finId: person.finid,
          fullName: person.full_name,
          city: person.city,
          workType: person.work_type,
        },
        access: { scopes: grant.granted_scopes, endsAt: grant.expires_at },
        ...view,
      })),

    async listRequests(lenderId, status) {
      const { rows } = await db.query(
        `select * from (${REQUESTS_SQL}) r where $2::text is null or current_status = $2
         order by requested_at desc limit 100`,
        [lenderId, status ?? null],
      );
      return rows.map(presentRequest);
    },

    /** The newest request for each FinID, most recently used first. */
    async listRecent(lenderId) {
      const { rows } = await db.query(
        `select * from (
           select distinct on (finid) * from (${REQUESTS_SQL}) r
           order by finid, (current_status = 'granted') desc, requested_at desc
         ) newest order by greatest(last_viewed_at, requested_at) desc limit 10`,
        [lenderId],
      );
      return rows.map(presentRequest);
    },

    saveEvaluation: (lenderId, finId) =>
      readProfile(lenderId, finId, 'evaluation_saved', async (tx, { grant, person, view }) => {
        const summary = summariseForEvaluation(view);
        const { rows } = await tx.query(
          `insert into evaluations (lender_id, worker_id, consent_id, summary)
           values ($1, $2, $3, $4) returning id, created_at`,
          [lenderId, grant.worker_id, grant.id, JSON.stringify(summary)],
        );
        return {
          id: rows[0].id,
          createdAt: rows[0].created_at,
          finId: person.finid,
          fullName: person.full_name,
          accessActive: true,
          ...summary,
        };
      }),

    /** Once access ends, the lender keeps the date and FinID but not the name or the figures. */
    async listEvaluations(lenderId, { search, risk, limit, offset }) {
      const { rows } = await db.query(
        `select e.id, e.created_at, e.summary, w.finid, a.full_name, c.granted_scopes,
           count(*) over ()::int as total
         from evaluations e
         join worker_profiles w on w.account_id = e.worker_id
         join accounts a on a.id = e.worker_id
         left join consents c on c.lender_id = e.lender_id and c.worker_id = e.worker_id
           and c.status = 'granted' and c.expires_at > now() and a.status = 'active'
         where e.lender_id = $1
           and ($2::text is null or position(lower($2) in lower(w.finid)) > 0
             or (c.id is not null and position(lower($2) in lower(a.full_name)) > 0))
           and ($3::text is null or (c.granted_scopes @> array['score', 'payments']
             and e.summary -> 'risk' ->> 'level' = $3))
         order by e.created_at desc, e.id limit $4 offset $5`,
        [lenderId, search ?? null, risk ?? null, limit, offset],
      );
      return {
        total: rows[0]?.total ?? 0,
        evaluations: rows.map((row) => {
          const active = row.granted_scopes !== null;
          return {
            id: row.id,
            createdAt: row.created_at,
            finId: row.finid,
            accessActive: active,
            fullName: active ? row.full_name : null,
            ...(active ? limitSummary(row.summary, row.granted_scopes) : {}),
          };
        }),
      };
    },
  };
}
