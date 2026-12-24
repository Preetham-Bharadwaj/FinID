import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { RAVI, addDemoRecords } from '../src/services/demoData.js';
import { TODAY, approvedRules, createTestApp, draftRules } from './helpers.js';

let app;
before(async () => {
  app = await createTestApp();
});
after(() => app.close());

const withDemoData = async (rules = approvedRules) => {
  const worker = await app.registerWorker({ workStartedOn: '2024-08-10' });
  await addDemoRecords({ db: app.db, workerId: worker.id, plan: RAVI, today: TODAY, rules });
  return worker;
};

test('dashboard with six months of data', async () => {
  const worker = await withDemoData();
  const { body } = await worker.get('/api/worker/dashboard').expect(200);

  assert.equal(body.income.average, 20000);
  assert.deepEqual(body.income.provenance, ['simulated']);
  assert.equal(body.consistency.label, 'Consistent');
  assert.equal(body.score.status, 'available');
  assert.ok(body.score.value >= 300 && body.score.value <= 900);
  assert.ok(body.score.change, 'history exists, so a change is shown');

  const { body: insights } = await worker.get('/api/worker/insights').expect(200);
  assert.equal(insights.history.at(-1).score, body.score.value);
  assert.ok(insights.helping.length > 0);

  const { body: alerts } = await worker.get('/api/worker/alerts').expect(200);
  const types = alerts.alerts.map((alert) => alert.type);
  for (const type of ['score_improved', 'payment_missed', 'low_activity']) assert.ok(types.includes(type), type);
  const newest = alerts.alerts.find((alert) => alert.type === 'score_improved');
  assert.match(newest.title, new RegExp(`up ${body.score.change.points} point`), 'the alert and the score page agree');
});

test('a score change is not shown without earlier history', async () => {
  const worker = await app.registerWorker({ workStartedOn: '2024-08-10' });
  for (const month of ['09', '10', '11']) {
    await worker.post('/api/worker/income', { amount: 15000, receivedOn: `2026-${month}-10`, source: 'Deliveries' }).expect(201);
    await worker.post('/api/worker/work-days', { workDate: `2026-${month}-10`, category: 'Deliveries' }).expect(201);
  }
  const { body } = await worker.get('/api/worker/dashboard').expect(200);
  assert.equal(body.score.status, 'available');
  assert.equal(body.score.change, null);
});

test('draft rules: everything works except the score', async () => {
  const draft = await createTestApp({ rules: draftRules });
  const worker = await draft.registerWorker();
  await addDemoRecords({ db: draft.db, workerId: worker.id, plan: RAVI, today: TODAY, rules: draftRules });
  const { body } = await worker.get('/api/worker/dashboard').expect(200);
  assert.deepEqual(body.score, { status: 'unavailable', reason: 'rules_not_approved' });
  assert.equal(body.income.average, 20000);
  await draft.close();
});

test('income can be added and removed, and is marked as typed in by the worker', async () => {
  const worker = await app.registerWorker();
  const { body: entry } = await worker
    .post('/api/worker/income', { amount: 1500.5, receivedOn: '2026-11-20', source: 'Repairs' })
    .expect(201);
  assert.equal(entry.provenance, 'user_entered');

  const { body: income } = await worker.get('/api/worker/income?months=3').expect(200);
  assert.equal(income.months.at(-1).amount, 1500.5);
  assert.equal(income.months.length, 3);
  assert.equal(income.months.at(-1).workDays, null);

  await worker.delete(`/api/worker/income/${entry.id}`).expect(204);
  assert.deepEqual((await worker.get('/api/worker/income')).body.records, []);
});

test('bad income is refused', async () => {
  const worker = await app.registerWorker();
  const add = (over) => worker.post('/api/worker/income', { amount: 100, receivedOn: '2026-11-20', source: 'x', ...over });
  await add({ amount: 0 }).expect(400);
  await add({ amount: '100' }).expect(400);
  await add({ amount: 1.234 }).expect(400);
  await add({ receivedOn: '2026-12-25' }).expect(400);
  await add({ receivedOn: '2026-02-30' }).expect(400);
  await add({ provenance: 'integrated' }).expect(400);
  await add({ workerId: 'someone-else' }).expect(400);
  await worker.get('/api/worker/income?months=12').expect(400);
});

test('demo records cannot be deleted by the worker', async () => {
  const worker = await withDemoData();
  const { body } = await worker.get('/api/worker/income').expect(200);
  await worker.delete(`/api/worker/income/${body.records[0].id}`).expect(404);
});

test('one worker cannot read or change another worker', async () => {
  const [owner, other] = [await withDemoData(), await app.registerWorker()];
  const { body: entry } = await owner
    .post('/api/worker/income', { amount: 100, receivedOn: '2026-11-20', source: 'x' })
    .expect(201);
  const { body: alerts } = await owner.get('/api/worker/alerts').expect(200);

  await other.delete(`/api/worker/income/${entry.id}`).expect(404);
  await other.post(`/api/worker/alerts/${alerts.alerts[0].id}/read`).expect(404);
  assert.deepEqual((await other.get('/api/worker/income')).body.records, []);
  assert.deepEqual((await other.get('/api/worker/alerts')).body.alerts, []);
});

test('alerts can be read, and are not repeated', async () => {
  const worker = await withDemoData();
  const first = (await worker.get('/api/worker/alerts').expect(200)).body;
  await worker.post(`/api/worker/alerts/${first.alerts[0].id}/read`).expect(200);
  assert.equal((await worker.get('/api/worker/alerts?unread=true')).body.unread, first.unread - 1);

  await worker.post('/api/worker/alerts/read-all').expect(204);
  await worker.patch('/api/worker/profile', { workStartedOn: '2024-08-10' }).expect(200);
  const again = (await worker.get('/api/worker/alerts')).body;
  assert.equal(again.unread, 0);
  assert.equal(again.alerts.length, first.alerts.length);
});

test('profile edits keep the FinID', async () => {
  const worker = await app.registerWorker();
  const { body } = await worker.patch('/api/worker/profile', { city: 'Mysuru' }).expect(200);
  assert.equal(body.city, 'Mysuru');
  assert.equal(body.finId, worker.finId);
  await worker.patch('/api/worker/profile', { finId: 'FIN-AAAA' }).expect(400);
  await worker.patch('/api/worker/profile', {}).expect(400);
});
