import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { RAVI, addDemoRecords } from '../src/services/demoData.js';
import { TODAY, approvedRules, createTestApp, share } from './helpers.js';

const ALL = ['income', 'score', 'work', 'payments'];
let app;
before(async () => {
  app = await createTestApp();
});
after(() => app.close());

async function people() {
  const worker = await app.registerWorker({ workStartedOn: '2024-08-10' });
  await addDemoRecords({ db: app.db, workerId: worker.id, plan: RAVI, today: TODAY, rules: approvedRules });
  return { worker, lender: await app.registerLender() };
}
const profileOf = (lender, finId) => lender.get(`/api/lender/profiles/${finId}`);

test('without permission nothing is returned, and unknown FinIDs look the same', async () => {
  const { worker, lender } = await people();
  const unknown = 'FIN-ZZZZ';

  const real = await profileOf(lender, worker.finId).expect(403);
  const fake = await profileOf(lender, unknown).expect(403);
  assert.deepEqual(real.body, fake.body);
  assert.doesNotMatch(JSON.stringify(real.body), /Ravi|Bengaluru/);

  const without = ({ finId, id, requestedAt, ...rest }) => rest; // eslint-disable-line no-unused-vars
  const search = async (finId) => without((await lender.post('/api/lender/search', { finId }).expect(200)).body);
  const ask = async (finId) =>
    without((await lender.post('/api/lender/requests', { finId, scopes: ALL }).expect(202)).body);
  assert.deepEqual(await search(worker.finId), await search(unknown));
  assert.deepEqual(await ask(worker.finId), await ask(unknown));
  assert.deepEqual(await search(worker.finId), await search(unknown));

  const { body } = await lender.get('/api/lender/requests').expect(200);
  assert.equal(body.requests.length, 2);
  assert.deepEqual(without(body.requests[0]), without(body.requests[1]));
});

test('a badly typed FinID gets a helpful message, lower case is fine', async () => {
  const lender = await app.registerLender();
  const { body } = await lender.post('/api/lender/search', { finId: 'FIN-12' }).expect(400);
  assert.equal(body.error.fields.finId, 'Enter a FinID like FIN-7K4P.');
  await lender.post('/api/lender/search', { finId: ' fin-7k4p ' }).expect(200);
});

test('with permission the lender sees score, risk, estimate and suggestion separately', async () => {
  const { worker, lender } = await people();
  await share(worker, lender);
  const { body } = await profileOf(lender, worker.finId).expect(200);

  assert.equal(body.identity.fullName, 'Ravi Kumar');
  assert.equal(body.income.average, 20000);
  assert.deepEqual(body.income.provenance, ['simulated']);
  assert.equal(body.payments.missed, 1);
  assert.equal(body.score.status, 'available');
  assert.ok(['Low', 'Medium', 'High'].includes(body.risk.level));
  assert.ok(Number.isInteger(body.repaymentEstimate.percent));
  assert.match(body.repaymentEstimate.note, /made-up data/);
  assert.equal(body.loanSuggestion.illustrative, true);
});

test('without a model the rest of the profile still works', async () => {
  const offline = await createTestApp({ model: null });
  const [worker, lender] = [await offline.registerWorker(), await offline.registerLender()];
  await share(worker, lender);
  const { body } = await profileOf(lender, worker.finId).expect(200);
  assert.deepEqual(body.repaymentEstimate, { status: 'unavailable', reason: 'model_not_configured' });
  assert.equal(body.identity.fullName, 'Ravi Kumar');
  await offline.close();
});

test('only the kinds of information the worker allowed are sent', async () => {
  const { worker, lender } = await people();
  await lender.post('/api/lender/requests', { finId: worker.finId, scopes: ['income', 'score'] }).expect(202);
  const { id } = (await worker.get('/api/worker/access')).body.requests[0];

  await worker.post(`/api/worker/access/${id}/allow`, { scopes: ['income', 'payments'] }).expect(400);
  await worker.post(`/api/worker/access/${id}/allow`, { scopes: [] }).expect(400);
  await worker.post(`/api/worker/access/${id}/allow`, { scopes: ['income'] }).expect(204);

  const { body } = await profileOf(lender, worker.finId).expect(200);
  assert.equal(body.income.status, 'available');
  for (const part of ['score', 'work', 'payments', 'risk', 'repaymentEstimate', 'loanSuggestion']) {
    assert.deepEqual(body[part], { status: 'not_shared' }, part);
  }
});

test('permission is for one lender only', async () => {
  const { worker, lender } = await people();
  await share(worker, lender);
  await profileOf(await app.registerLender(), worker.finId).expect(403);
});

test('declined, stopped and expired access are all refused', async () => {
  const { worker, lender } = await people();
  await lender.post('/api/lender/requests', { finId: worker.finId, scopes: ALL }).expect(202);
  const { id } = (await worker.get('/api/worker/access')).body.requests[0];
  await worker.post(`/api/worker/access/${id}/decline`).expect(204);
  await profileOf(lender, worker.finId).expect(403);
  await worker.post(`/api/worker/access/${id}/allow`, { scopes: ALL }).expect(409);

  const second = await share(worker, lender);
  await profileOf(lender, worker.finId).expect(200);
  await worker.post(`/api/worker/access/${second}/stop`).expect(204);
  await profileOf(lender, worker.finId).expect(403);

  const third = await share(worker, lender);
  await app.db.query(`update consents set expires_at = now() - interval '1 second' where id = $1`, [third]);
  await profileOf(lender, worker.finId).expect(403);
  await lender.post('/api/lender/evaluations', { finId: worker.finId }).expect(403);

  const { body } = await lender.get('/api/lender/requests').expect(200);
  assert.deepEqual(body.requests.map((r) => r.status).sort(), ['declined', 'expired', 'revoked']);
  assert.ok(body.requests.every((r) => r.fullName === null));
});

test('if sharing stops while the profile is loading, nothing is returned', async () => {
  const { worker, lender } = await people();
  await share(worker, lender);
  const { transaction } = app.db;
  app.db.transaction = async (work) => {
    app.db.transaction = transaction;
    await app.db.query(`update consents set status = 'revoked' where worker_id = $1`, [worker.id]);
    return transaction(work);
  };
  await profileOf(lender, worker.finId).expect(403);
});

test('another worker cannot answer or stop a request', async () => {
  const { worker, lender } = await people();
  await lender.post('/api/lender/requests', { finId: worker.finId, scopes: ALL }).expect(202);
  const { id } = (await worker.get('/api/worker/access')).body.requests[0];
  const other = await app.registerWorker();
  await other.post(`/api/worker/access/${id}/allow`, { scopes: ALL }).expect(404);
  await other.post(`/api/worker/access/${id}/decline`).expect(404);
  await other.post(`/api/worker/access/${id}/stop`).expect(404);
});

test('the worker sees who is asking, once per request', async () => {
  const { worker, lender } = await people();
  for (let i = 0; i < 2; i += 1) {
    await lender.post('/api/lender/requests', { finId: worker.finId, scopes: ['income'] }).expect(202);
  }
  const { requests } = (await worker.get('/api/worker/access')).body;
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].lender, {
    name: 'Anita Rao', organisationName: 'Demo Finance Co.', verified: false,
  });
  const { alerts } = (await worker.get('/api/worker/alerts')).body;
  assert.equal(alerts.filter((a) => a.type === 'access_request').length, 1);
});

test('evaluations are saved, searchable, and lose their details when access ends', async () => {
  const { worker, lender } = await people();
  const consentId = await share(worker, lender);
  const { body: saved } = await lender.post('/api/lender/evaluations', { finId: worker.finId }).expect(201);
  const list = async (query = '') => (await lender.get(`/api/lender/evaluations${query}`).expect(200)).body;

  assert.equal((await list()).evaluations[0].score.value, saved.score.value);
  assert.equal((await list('?search=ravi')).total, 1);
  assert.equal((await list(`?risk=${saved.risk.level}`)).total, 1);
  assert.equal((await list('?search=nobody')).total, 0);

  await worker.post(`/api/worker/access/${consentId}/stop`).expect(204);
  const [row] = (await list()).evaluations;
  assert.deepEqual(Object.keys(row).sort(), ['accessActive', 'createdAt', 'finId', 'fullName', 'id']);
  assert.equal(row.fullName, null);
  assert.equal((await list('?search=ravi')).total, 0);
  assert.equal((await list(`?risk=${saved.risk.level}`)).total, 0);

  const other = await app.registerLender();
  assert.equal((await other.get('/api/lender/evaluations')).body.total, 0);
});

test('recent profiles show the latest state of each FinID', async () => {
  const { worker, lender } = await people();
  await share(worker, lender);
  await profileOf(lender, worker.finId).expect(200);
  await lender.post('/api/lender/requests', { finId: 'FIN-YYYY', scopes: ALL }).expect(202);
  const { profiles } = (await lender.get('/api/lender/recent').expect(200)).body;
  const byId = Object.fromEntries(profiles.map((p) => [p.finId, p]));
  assert.equal(byId[worker.finId].fullName, 'Ravi Kumar');
  assert.ok(byId[worker.finId].lastViewedAt);
  assert.equal(byId['FIN-YYYY'].status, 'pending');
});

test('views and decisions are written to the audit trail', async () => {
  const { worker, lender } = await people();
  const id = await share(worker, lender);
  await profileOf(lender, worker.finId).expect(200);
  await worker.post(`/api/worker/access/${id}/stop`).expect(204);
  const { rows } = await app.db.query('select event from access_events where consent_id = $1', [id]);
  assert.deepEqual(rows.map((r) => r.event).sort(), [
    'access_granted', 'access_requested', 'access_revoked', 'profile_viewed',
  ]);
});

test('FinID guessing is slowed down', async () => {
  const lender = await app.registerLender();
  for (let i = 0; i < 30; i += 1) await lender.post('/api/lender/search', { finId: 'FIN-ABCD' }).expect(200);
  await lender.post('/api/lender/search', { finId: 'FIN-ABCD' }).expect(429);
});

test("the browser's own Supabase key cannot read any table", async () => {
  const { rows: tables } = await app.db.query(
    `select relname, relrowsecurity,
       has_table_privilege('anon', oid, 'select,insert,update,delete') as anon,
       has_table_privilege('authenticated', oid, 'select,insert,update,delete') as logged_in
     from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'`,
  );
  assert.equal(tables.length, 11);
  for (const table of tables) {
    assert.deepEqual([table.relrowsecurity, table.anon, table.logged_in], [true, false, false], table.relname);
  }
});
