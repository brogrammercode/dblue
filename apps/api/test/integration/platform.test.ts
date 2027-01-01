import { createHash, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import type { INestApplication } from '@nestjs/common';
import { Pool } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { trackerToday } from '../../src/modules/consistency/calendar';

const ORIGIN = 'http://localhost:5173';
const HASH = (input: string) => createHash('sha256').update(input).digest('hex');
type Actor = { id: string; email: string; cookie: string; csrf: string };
let app: INestApplication;
let db: Pool;
let owner: Actor;
let member: Actor;
let outsider: Actor;
let admin: Actor;
const compiled = createRequire(__filename);

async function fixture(admin = false): Promise<Actor> {
  const tag = randomBytes(12).toString('hex');
  const email = tag + '@example.invalid';
  const session = randomBytes(32).toString('hex');
  const csrf = randomBytes(32).toString('hex');
  const { rows } = await db.query<{ id: string }>('INSERT INTO platform.accounts(email,display_name,is_admin) VALUES($1,$2,$3) RETURNING id', [email, 'Synthetic ' + tag, admin]);
  await db.query("INSERT INTO platform.sessions(digest,account_id,csrf_digest,expires_at) VALUES($1,$2,$3,now()+interval '1 hour')", [HASH(session), rows[0].id, HASH(csrf)]);
  return { id: rows[0].id, email, cookie: 'dblue-local-session=' + session, csrf };
}

function as(actor: Actor, method: 'get' | 'put' | 'post' | 'patch' | 'delete', path: string) {
  return request(app.getHttpServer())[method]('/api/v1' + path).set('Cookie', actor.cookie).set('Origin', ORIGIN).set('x-csrf-token', actor.csrf);
}

beforeAll(async () => {
  const url = new URL(process.env.DATABASE_URL ?? 'postgres://invalid');
  if (!['127.0.0.1', 'localhost'].includes(url.hostname) || url.pathname !== '/dblue_test') {
    throw new Error('Integration tests require the isolated local dblue_test database.');
  }
  db = new Pool({ connectionString: url.toString() });
  await db.query("UPDATE platform.settings SET value=$1 WHERE key='APPROVED_ORIGINS'", [JSON.stringify([ORIGIN])]);
  owner = await fixture();
  member = await fixture();
  outsider = await fixture();
  admin = await fixture(true);
  const { createApp } = compiled('../../dist/bootstrap.js') as { createApp: () => Promise<INestApplication> };
  app = await createApp();
  await app.init();
});

afterAll(async () => { await app?.close(); await db?.end(); });

describe('platform over HTTP and PostgreSQL', () => {
  it('returns safe headers and rejects anonymous access', async () => {
    await request(app.getHttpServer()).get('/api/v1/health').expect(200).expect('x-request-id', /.+/);
    const result = await request(app.getHttpServer()).get('/api/v1/me').expect(401).expect('cache-control', 'private, no-store');
    expect(result.body.status).toBe(401);
    await as(owner, 'get', '/admin/settings').expect(403);
    await request(app.getHttpServer()).get('/api/v1/bootstrap').expect(200);
    await as(owner, 'post', '/trackers').unset('x-csrf-token').send({ name: 'Rejected', timeZone: 'UTC' }).expect(403);
    await as(owner, 'post', '/trackers').set('Origin', 'https://unapproved.example').send({ name: 'Rejected', timeZone: 'UTC' }).expect(403);
  });

  it('keeps two member heatmaps independent and preserves history through revocation', async () => {
    const tracker = (await as(owner, 'post', '/trackers').send({ name: 'Shared practice', timeZone: 'UTC' }).expect(201)).body.id;
    const path = '/trackers/' + tracker;
    const day = trackerToday('UTC');
    await as(owner, 'post', path + '/members').send({ email: member.email }).expect(204);
    await as(outsider, 'get', path + '/heatmap').expect(404);
    await as(admin, 'get', path + '/heatmap').expect(404);
    await as(member, 'get', path + '/members').expect(404);
    await Promise.all([
      as(owner, 'put', path + '/check-ins/' + day).send({ complete: true }).expect(200),
      as(member, 'put', path + '/check-ins/' + day).send({ complete: true }).expect(200),
    ]);
    await as(member, 'put', path + '/check-ins/' + day).send({ complete: true }).expect(200);
    await as(owner, 'put', path + '/check-ins/' + day).send({ complete: false }).expect(200);
    expect((await as(owner, 'get', path + '/heatmap').expect(200)).body.days).toEqual([]);
    expect((await as(member, 'get', path + '/heatmap').expect(200)).body.days).toEqual([day]);
    await as(owner, 'delete', path + '/members/' + member.id).expect(204);
    await as(member, 'get', path + '/heatmap').expect(404);
    await as(member, 'put', path + '/check-ins/' + day).send({ complete: false }).expect(404);
    await as(owner, 'post', path + '/members').send({ email: member.email }).expect(204);
    expect((await as(member, 'get', path + '/heatmap').expect(200)).body.days).toEqual([day]);
    const [revoked, attempted] = await Promise.all([
      as(owner, 'delete', path + '/members/' + member.id),
      as(member, 'put', path + '/check-ins/' + day).send({ complete: true }),
    ]);
    expect(revoked.status).toBe(204);
    expect([200, 404]).toContain(attempted.status);
    await as(member, 'get', path + '/heatmap').expect(404);
    await as(owner, 'post', path + '/members').send({ email: member.email }).expect(204);
    await as(owner, 'patch', path).send({ archived: true }).expect(200);
    await as(member, 'put', path + '/check-ins/' + day).send({ complete: false }).expect(409);
  });

  it('returns only projected columns and paginates without duplicating rows', async () => {
    await as(owner, 'post', '/trackers').send({ name: 'Projection A', timeZone: 'UTC' }).expect(201);
    await as(owner, 'post', '/trackers').send({ name: 'Projection B', timeZone: 'UTC' }).expect(201);
    const initial = (await as(owner, 'get', '/trackers?fields=id,name&limit=1').expect(200)).body;
    expect(Object.keys(initial.items[0]).sort()).toEqual(['id', 'name']);
    expect(initial.nextCursor).toBeTruthy();
    const next = (await as(owner, 'get', '/trackers?fields=id,name&limit=1&cursor=' + initial.nextCursor).expect(200)).body;
    expect(next.items[0].id).not.toBe(initial.items[0].id);
    expect(next.nextCursor).toBeNull();
    await as(outsider, 'get', '/trackers?fields=id,name&limit=1&cursor=' + initial.nextCursor).expect(400);
    await as(owner, 'get', '/trackers?fields=owner_id').expect(400);
    await as(owner, 'get', '/trackers?fields=constructor').expect(400);
  });

  it('reports a current streak that began before the visible year', async () => {
    const tracker = (await as(member, 'post', '/trackers').send({ name: 'Long streak', timeZone: 'UTC' }).expect(201)).body.id;
    await db.query(
      'INSERT INTO consistency.check_ins(tracker_id,member_id,local_date) SELECT $1::uuid,$2::uuid,$3::date-day FROM generate_series(0,400) day',
      [tracker, member.id, trackerToday('UTC')],
    );
    const heatmap = (await as(member, 'get', '/trackers/' + tracker + '/heatmap').expect(200)).body;
    expect(heatmap.current).toBe(401);
    expect(heatmap.completed).toBeLessThan(401);
  });

  it('applies and restores runtime settings with revision conflicts and audit evidence', async () => {
    const key = 'REQUEST_CONCURRENCY';
    const original = (await as(admin, 'get', '/admin/settings').expect(200)).body.find((row: { key: string }) => row.key === key);
    const value = original.value === 3 ? 2 : 3;
    const path = '/admin/settings/' + key;
    const saved = (await as(admin, 'patch', path).send({ value, revision: original.revision }).expect(200)).body;
    try {
      await as(admin, 'patch', path).send({ value, revision: original.revision }).expect(409);
      expect((await as(owner, 'get', '/me/workspace').expect(200)).body.concurrency).toBe(value);
      const audit = (await as(admin, 'get', '/admin/audit').expect(200)).body.items;
      expect(audit.some((row: { target: string }) => row.target === key)).toBe(true);
    } finally {
      await as(admin, 'patch', path).send({ value: original.value, revision: saved.revision }).expect(200);
    }
  });

  it('binds first-admin setup to the browser challenge and allows it only once', async () => {
    const original = process.env.INITIAL_ADMIN_SETUP_TOKEN;
    const localSecret = randomBytes(32).toString('hex');
    process.env.INITIAL_ADMIN_SETUP_TOKEN = localSecret;
    const clientId = 'synthetic-browser.apps.googleusercontent.com';
    const google = compiled('google-auth-library') as typeof import('google-auth-library');
    let nonce = '';
    const tag = randomBytes(10).toString('hex');
    const verify = async () => {
      const payload = {
        iss: 'https://accounts.google.com', aud: clientId, sub: tag, iat: 0, exp: 0,
        email: tag + '@gmail.com', email_verified: true, nonce,
      };
      return new google.LoginTicket('', payload);
    };
    const mock = vi.spyOn(google.OAuth2Client.prototype, 'verifyIdToken').mockImplementation(verify as typeof google.OAuth2Client.prototype.verifyIdToken);
    const originalSettings = await db.query<{ key: string; value: unknown }>("SELECT key,value FROM platform.settings WHERE key IN ('GOOGLE_CLIENT_ID','APPROVED_ORIGINS')");
    const originalSetup = await db.query<{ completed: boolean }>('SELECT completed FROM platform.setup WHERE singleton');
    await db.query('UPDATE platform.setup SET completed=false WHERE singleton');
    const browser = request.agent(app.getHttpServer());
    const body = { setupToken: localSecret, clientId, origins: [ORIGIN], credential: 'synthetic-google-credential'.repeat(2) };
    try {
      await browser.post('/api/v1/setup/complete').set('Origin', ORIGIN).send(body).expect(401);
      nonce = (await browser.get('/api/v1/auth/challenge').expect(200)).body.nonce;
      const setup = await browser.post('/api/v1/setup/complete').set('Origin', ORIGIN).send(body).expect(201);
      expect(setup.body.admin).toBe(true);
      const session = await browser.get('/api/v1/me').expect(200);
      expect(session.body.id).toBe(setup.body.id);
      nonce = (await browser.get('/api/v1/auth/challenge').expect(200)).body.nonce;
      await browser.post('/api/v1/setup/complete').set('Origin', ORIGIN).send(body).expect(409);
      expect(mock).toHaveBeenCalledWith({ idToken: body.credential, audience: clientId });
    } finally {
      mock.mockRestore();
      if (original === undefined) delete process.env.INITIAL_ADMIN_SETUP_TOKEN;
      else process.env.INITIAL_ADMIN_SETUP_TOKEN = original;
      await db.query('UPDATE platform.setup SET completed=$1 WHERE singleton', [originalSetup.rows[0].completed]);
      for (const row of originalSettings.rows) await db.query('UPDATE platform.settings SET value=$1 WHERE key=$2', [JSON.stringify(row.value), row.key]);
    }
  });
});
