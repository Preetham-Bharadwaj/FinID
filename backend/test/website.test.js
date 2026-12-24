import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';

test('serves the website, but never in place of an API answer', async () => {
  const website = mkdtempSync(join(tmpdir(), 'finid-web-'));
  writeFileSync(join(website, 'index.html'), '<title>FinID</title>');
  const api = request(createApp({ db: {}, auth: {}, website }));

  assert.match((await api.get('/worker/income').set('Accept', 'text/html').expect(200)).text, /FinID/);
  const { body } = await api.get('/api/nothing').set('Accept', 'text/html').expect(404);
  assert.equal(body.error.code, 'NOT_FOUND');
  await api.get('/api/worker/dashboard').set('Accept', 'text/html').expect(401);
});
