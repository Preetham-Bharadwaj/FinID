import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { FINID_PATTERN } from '../src/lib/finid.js';
import { PASSWORD, createTestApp } from './helpers.js';

let app;
before(async () => {
  app = await createTestApp();
});
after(() => app.close());

const signUp = {
  email: 'New@Test.example ',
  password: PASSWORD,
  fullName: 'Sunita Pal',
  city: 'Pune',
  workType: 'Tailor',
};

test('a new worker gets a FinID and an empty, honest dashboard', async () => {
  const { body } = await app.api.post('/api/auth/register/worker').send(signUp).expect(201);
  assert.match(body.user.finId, FINID_PATTERN);
  assert.equal(body.user.role, 'worker');
  assert.equal(body.user.email, 'new@test.example');

  const dashboard = (await app.as(body.session.accessToken).get('/api/worker/dashboard').expect(200)).body;
  assert.deepEqual(dashboard.score, { status: 'unavailable', reason: 'insufficient_data' });
  assert.equal(dashboard.income.average, null);
  assert.equal(dashboard.consistency.label, 'Insufficient data');
  assert.deepEqual(dashboard.alerts, { unread: 0, latest: [] });
});

test('sign-up explains what is wrong, field by field', async () => {
  const { body } = await app.api
    .post('/api/auth/register/worker')
    .send({ email: 'nope', password: 'short', fullName: ' ' })
    .expect(400);
  assert.deepEqual(Object.keys(body.error.fields).sort(), ['city', 'email', 'fullName', 'password', 'workType']);
});

test('the role cannot be chosen in the form', async () => {
  await app.api
    .post('/api/auth/register/worker')
    .send({ ...signUp, email: 'sneaky@test.example', role: 'lender' })
    .expect(400);
});

test('an email can only be used once', async () => {
  await app.api.post('/api/auth/register/worker').send({ ...signUp, email: 'twice@test.example' }).expect(201);
  const { body } = await app.api
    .post('/api/auth/register/lender')
    .send({ email: 'twice@test.example', password: PASSWORD, fullName: 'A', organisationName: 'B' })
    .expect(409);
  assert.equal(body.error.code, 'EMAIL_IN_USE');
});

test('a failed profile does not leave a half-made login behind', async () => {
  const transaction = app.db.transaction;
  app.db.transaction = async () => {
    throw new Error('database down');
  };
  const { body } = await app.api
    .post('/api/auth/register/worker')
    .send({ ...signUp, email: 'half@test.example' })
    .expect(500);
  app.db.transaction = transaction;
  assert.equal(body.error.message, 'Something went wrong. Please try again.');
  assert.equal(app.auth.users.has('half@test.example'), false);
});

test('login checks the password and uses the right portal', async () => {
  const worker = await app.registerWorker();
  const login = (over) => app.api.post('/api/auth/login').send({ email: worker.email, password: PASSWORD, role: 'worker', ...over });
  await login().expect(200);
  const wrong = await login({ password: 'wrong' }).expect(401);
  const unknown = await login({ email: 'nobody@test.example' }).expect(401);
  assert.deepEqual(wrong.body, unknown.body);
  assert.equal((await login({ role: 'lender' }).expect(403)).body.error.code, 'WRONG_ROLE');
});

test('repeated wrong passwords are slowed down', async () => {
  const attempt = () =>
    app.api.post('/api/auth/login').send({ email: 'target@test.example', password: 'x', role: 'worker' });
  for (let i = 0; i < 10; i += 1) await attempt().expect(401);
  await attempt().expect(429);
});

test('protected pages need a valid login and the right role', async () => {
  const worker = await app.registerWorker();
  const lender = await app.registerLender();
  await app.api.get('/api/worker/dashboard').expect(401);
  await app.as('made-up-token').get('/api/worker/dashboard').expect(401);
  await worker.get('/api/lender/recent').expect(403);
  await lender.get('/api/worker/dashboard').expect(403);
});

test('a login without a FinID account, or a disabled one, is refused', async () => {
  await app.auth.createUser({ email: 'direct@test.example', password: PASSWORD });
  const direct = await app.auth.signIn({ email: 'direct@test.example', password: PASSWORD });
  await app.as(direct.session.accessToken).get('/api/me').expect(403);

  const worker = await app.registerWorker();
  await app.db.query(`update accounts set status = 'disabled' where id = $1`, [worker.id]);
  await worker.get('/api/me').expect(403);
});

test('logout ends the session', async () => {
  const worker = await app.registerWorker();
  await worker.post('/api/auth/logout').expect(204);
  await worker.get('/api/me').expect(401);
});

test('changing a password needs the current one, resetting needs a reset link', async () => {
  const worker = await app.registerWorker();
  await worker.post('/api/auth/change-password', { currentPassword: 'wrong', newPassword: 'another-password' }).expect(400);
  await worker.post('/api/auth/reset-password', { newPassword: 'another-password' }).expect(403);
  const { body } = await worker
    .post('/api/auth/change-password', { currentPassword: PASSWORD, newPassword: 'another-password' })
    .expect(200);
  await worker.get('/api/worker/profile').expect(401);
  await app.as(body.session.accessToken).get('/api/worker/profile').expect(200);

  const reset = app.as(app.auth.startReset(worker.email));
  await reset.post('/api/auth/reset-password', { newPassword: 'third-password' }).expect(204);
  await app.api.post('/api/auth/login').send({ email: worker.email, password: 'third-password', role: 'worker' }).expect(200);
});
