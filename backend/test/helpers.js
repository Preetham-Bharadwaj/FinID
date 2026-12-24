import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createDb } from '../src/db.js';
import { defaultRules } from '../src/domain/rules.js';
import { ApiError } from '../src/lib/errors.js';

const MIGRATION = readFileSync(
  new URL('../../supabase/migrations/20261224000000_init.sql', import.meta.url),
  'utf8',
);

// The parts of Supabase that the migration expects to exist already.
const SUPABASE_STUB = `
  do $$ begin
    if not exists (select from pg_roles where rolname = 'anon') then create role anon; end if;
    if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
  end $$;
  create schema auth;
  create table auth.users (id uuid primary key);
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;`;

/** Postgres that runs inside Node, so tests need no setup. */
function createEmbeddedDb() {
  const lite = new PGlite({ parsers: { 1082: (value) => value, 1700: Number } });
  return {
    query: (text, values) => lite.query(text, values),
    transaction: (work) => lite.transaction((tx) => work({ query: (text, values) => tx.query(text, values) })),
    exec: (sql) => lite.exec(sql),
    close: () => lite.close(),
  };
}

/** Uses a real Postgres server when TEST_DATABASE_URL is set. That database is wiped. */
export async function createTestDb() {
  const url = process.env.TEST_DATABASE_URL;
  if (url && !/@(localhost|127\.0\.0\.1)[:/]/.test(url)) {
    throw new Error('TEST_DATABASE_URL must be a local database, because the tests erase it.');
  }
  const db = url ? createDb(url) : createEmbeddedDb();
  const exec = url ? (sql) => db.query(sql) : db.exec;
  if (url) await exec('drop schema if exists auth cascade; drop schema public cascade; create schema public;');
  await exec(SUPABASE_STUB);
  await exec(MIGRATION);
  return db;
}

/** Stands in for Supabase Auth. */
export function createFakeAuth(db) {
  const users = new Map();
  const tokens = new Map();
  const startSession = (user) => {
    const accessToken = randomUUID();
    const refreshToken = randomUUID();
    tokens.set(accessToken, user);
    tokens.set(refreshToken, user);
    return { userId: user.id, email: user.email, session: { accessToken, refreshToken, expiresAt: 0 } };
  };
  return {
    users,
    startReset(email) {
      const { session } = startSession(users.get(email));
      tokens.set(session.accessToken, { ...users.get(email), passwordReset: true });
      return session.accessToken;
    },
    async createUser({ email, password }) {
      if (users.has(email)) throw new ApiError(409, 'EMAIL_IN_USE', 'In use.');
      const user = { id: randomUUID(), email, password };
      users.set(email, user);
      await db.query('insert into auth.users (id) values ($1)', [user.id]);
      return user.id;
    },
    async deleteUser(id) {
      for (const [email, user] of users) if (user.id === id) users.delete(email);
      await db.query('delete from auth.users where id = $1', [id]);
    },
    async signIn({ email, password }) {
      const user = users.get(email);
      return user && user.password === password ? startSession(user) : null;
    },
    refresh: async (token) => (tokens.has(token) ? startSession(tokens.get(token)) : null),
    async getUser(token) {
      const user = tokens.get(token);
      return user ? { userId: user.id, email: user.email, passwordReset: user.passwordReset ?? false } : null;
    },
    signOut: async (token) => void tokens.delete(token),
    sendPasswordReset: async () => {},
    async setPassword(id, password) {
      for (const user of users.values()) if (user.id === id) user.password = password;
      // Like Supabase: a new password ends every login of that person.
      for (const [token, user] of tokens) if (user.id === id) tokens.delete(token);
    },
  };
}

const withApproval = (approved) => {
  const rules = structuredClone(defaultRules);
  for (const section of ['score', 'risk', 'loan']) rules[section].approved = approved;
  return rules;
};
export const approvedRules = withApproval(true);
export const draftRules = withApproval(false);

export const TODAY = '2026-12-24';
export const PASSWORD = 'a-long-password';

export async function createTestApp({ rules = approvedRules, today = () => TODAY, model } = {}) {
  const db = await createTestDb();
  const auth = createFakeAuth(db);
  const api = request(createApp({ db, auth, rules, today, model, trustProxy: 1 }));

  const as = (token) => {
    const call = (method) => (path, body) => {
      const pending = api[method](path).set('Authorization', `Bearer ${token}`);
      return body === undefined ? pending : pending.send(body);
    };
    return { get: call('get'), post: call('post'), patch: call('patch'), delete: call('delete') };
  };

  let count = 0;
  const register = async (role, body) => {
    count += 1;
    const email = `person${count}@test.example`;
    const response = await api
      .post(`/api/auth/register/${role}`)
      .set('X-Forwarded-For', `10.0.0.${count}`) // Each person has their own address, so sign-up limits do not add up.
      .send({ email, password: PASSWORD, ...body });
    if (response.status !== 201) throw new Error(`Register failed: ${JSON.stringify(response.body)}`);
    const { user, session } = response.body;
    return { ...user, token: session.accessToken, ...as(session.accessToken) };
  };

  return {
    api,
    as,
    db,
    auth,
    registerWorker: (extra) =>
      register('worker', { fullName: 'Ravi Kumar', city: 'Bengaluru', workType: 'Delivery partner', ...extra }),
    registerLender: (extra) =>
      register('lender', { fullName: 'Anita Rao', organisationName: 'Demo Finance Co.', ...extra }),
    close: () => db.close(),
  };
}

/** The lender asks and the worker says yes. Returns the request's id. */
export async function share(worker, lender, scopes = ['income', 'score', 'work', 'payments']) {
  await lender.post('/api/lender/requests', { finId: worker.finId, scopes }).expect(202);
  const { body } = await worker.get('/api/worker/access').expect(200);
  const { id } = body.requests.find((r) => r.status === 'pending');
  await worker.post(`/api/worker/access/${id}/allow`, { scopes }).expect(204);
  return id;
}
