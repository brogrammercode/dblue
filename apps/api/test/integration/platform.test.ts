import { createHash, randomBytes, randomUUID } from 'node:crypto';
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
    await as(owner, 'get', '/admin/accounts').expect(403);
    const accounts = (await as(admin, 'get', '/admin/accounts').expect(200)).body as Array<Record<string, unknown>>;
    expect(accounts.some(row => row.email === admin.email && row.admin === true)).toBe(true);
    expect(accounts.every(row => !('google_sub' in row))).toBe(true);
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

  it('stores provider credentials in write-only platform.secrets with redacted audit logs', async () => {
    const secretValue = 'synthetic-provider-secret-' + randomBytes(12).toString('hex');
    const original = await db.query<{ key: string; value: string; revision: number }>(
      "SELECT key, value, revision FROM platform.secrets WHERE key='GOOGLE_CLIENT_SECRET'",
    );
    try {
      await db.query("DELETE FROM platform.secrets WHERE key='GOOGLE_CLIENT_SECRET'");
      await as(owner, 'get', '/admin/secrets').expect(403);
      await as(owner, 'put', '/admin/secrets/GOOGLE_CLIENT_SECRET').send({ value: secretValue, revision: 0 }).expect(403);
      await as(admin, 'put', '/admin/secrets/GOOGLE_CLIENT_SECRET').unset('x-csrf-token').send({ value: secretValue, revision: 0 }).expect(403);

      const initialList = (await as(admin, 'get', '/admin/secrets').expect(200)).body as Array<{ key: string; configured: boolean; revision: number; value?: string }>;
      const entry = initialList.find(item => item.key === 'GOOGLE_CLIENT_SECRET')!;
      expect(entry.configured).toBe(false);
      expect(entry.revision).toBe(0);
      expect(entry.value).toBeUndefined();

      const saved = (await as(admin, 'put', '/admin/secrets/GOOGLE_CLIENT_SECRET').send({ value: secretValue, revision: 0 }).expect(200)).body;
      expect(saved).toEqual({ key: 'GOOGLE_CLIENT_SECRET', configured: true, revision: 1 });
      await as(admin, 'put', '/admin/secrets/GOOGLE_CLIENT_SECRET').send({ value: secretValue + '-stale', revision: 0 }).expect(409);

      const afterList = (await as(admin, 'get', '/admin/secrets').expect(200)).body as Array<{ key: string; configured: boolean; revision: number; value?: string }>;
      expect(afterList.find(item => item.key === 'GOOGLE_CLIENT_SECRET')).toMatchObject({ configured: true, revision: 1 });
      expect(JSON.stringify(afterList)).not.toContain(secretValue);

      const audit = (await as(admin, 'get', '/admin/audit').expect(200)).body.items as Array<{ action: string; target: string; details: unknown }>;
      const secretAudit = audit.find(item => item.action === 'secret.update' && item.target === 'GOOGLE_CLIENT_SECRET')!;
      expect(secretAudit).toBeTruthy();
      expect(JSON.stringify(secretAudit.details)).not.toContain(secretValue);
    } finally {
      await db.query("DELETE FROM platform.secrets WHERE key='GOOGLE_CLIENT_SECRET'");
      if (original.rows[0]) {
        await db.query(
          'INSERT INTO platform.secrets(key, value, revision) VALUES($1, $2, $3)',
          [original.rows[0].key, original.rows[0].value, original.rows[0].revision],
        );
      }
    }
  });

  it('binds server-side Google OIDC setup and login to the browser cookie and database secrets', async () => {
    const localSetupSecret = randomBytes(32).toString('hex');
    const localClientSecret = 'synthetic-client-secret-' + randomBytes(12).toString('hex');
    const clientId = 'synthetic-browser.apps.googleusercontent.com';
    const google = compiled('google-auth-library') as typeof import('google-auth-library');
    let nextNonce = '';
    let nextSub = randomBytes(10).toString('hex');
    let nextEmail = nextSub + '@gmail.com';
    const tokenMock = vi.spyOn(google.OAuth2Client.prototype, 'getToken').mockImplementation(
      (async () => ({ tokens: { id_token: 'synthetic-id-token' }, res: null })) as unknown as typeof google.OAuth2Client.prototype.getToken,
    );
    const verifyMock = vi.spyOn(google.OAuth2Client.prototype, 'verifyIdToken').mockImplementation(
      (async () => new google.LoginTicket('', {
        iss: 'https://accounts.google.com', aud: clientId, sub: nextSub, iat: 0, exp: 0,
        email: nextEmail, email_verified: true, nonce: nextNonce,
        picture: 'https://lh3.googleusercontent.com/a/synthetic-avatar',
      })) as typeof google.OAuth2Client.prototype.verifyIdToken,
    );
    const originalSettings = await db.query<{ key: string; value: unknown }>("SELECT key,value FROM platform.settings WHERE key IN ('GOOGLE_CLIENT_ID','APPROVED_ORIGINS')");
    const originalSecrets = await db.query<{ key: string; value: string; revision: number }>('SELECT key,value,revision FROM platform.secrets');
    const originalSetup = await db.query<{ completed: boolean }>('SELECT completed FROM platform.setup WHERE singleton');
    await db.query('UPDATE platform.setup SET completed=false WHERE singleton');
    await db.query('DELETE FROM platform.oauth_attempts');
    await db.query('DELETE FROM platform.secrets');
    const browser = request.agent(app.getHttpServer());
    const otherBrowser = request.agent(app.getHttpServer());
    const setupBody = { setupToken: localSetupSecret, clientId, clientSecret: localClientSecret, origins: [ORIGIN] };
    try {
      // Missing DB setup token rejects setup start.
      await browser.post('/api/v1/setup/start').set('Origin', ORIGIN).send(setupBody).expect(403);
      await db.query("INSERT INTO platform.secrets(key, value, revision) VALUES('INITIAL_ADMIN_SETUP_TOKEN', $1, 1)", [localSetupSecret]);

      await browser.post('/api/v1/setup/start').set('Origin', ORIGIN).send({ ...setupBody, setupToken: 'wrong-secret'.repeat(4) }).expect(403);
      await browser.post('/api/v1/setup/start').set('Origin', 'https://unapproved.example').send(setupBody).expect(403);

      // Cancelled attempt is consumed and cannot be replayed.
      const cancelStart = await browser.post('/api/v1/setup/start').set('Origin', ORIGIN).send(setupBody).expect(200);
      const cancelUrl = new URL(cancelStart.body.authorizationUrl);
      expect(cancelUrl.origin).toBe('https://accounts.google.com');
      expect(cancelUrl.searchParams.get('code_challenge_method')).toBe('S256');
      expect(cancelUrl.searchParams.get('redirect_uri')).toBe(ORIGIN + '/api/v1/auth/google/callback');
      const cancelState = cancelUrl.searchParams.get('state')!;
      const cancelCb = await browser.get('/api/v1/auth/google/callback').query({ state: cancelState, error: 'access_denied' }).expect(303);
      expect(cancelCb.headers.location).toBe('/sign-in?auth_error=cancelled');
      const replayCb = await browser.get('/api/v1/auth/google/callback').query({ state: cancelState, code: 'abc' }).expect(303);
      expect(replayCb.headers.location).toBe('/sign-in?auth_error=expired');

      // Wrong browser cookie rejects callback and consumes state.
      const mismatchStart = await browser.post('/api/v1/setup/start').set('Origin', ORIGIN).send(setupBody).expect(200);
      const mismatchState = new URL(mismatchStart.body.authorizationUrl).searchParams.get('state')!;
      const mismatchCb = await otherBrowser.get('/api/v1/auth/google/callback').query({ state: mismatchState, code: 'abc' }).expect(303);
      expect(mismatchCb.headers.location).toBe('/sign-in?auth_error=invalid_state');

      // Valid setup completes atomically, stores GOOGLE_CLIENT_SECRET in DB, and consumes INITIAL_ADMIN_SETUP_TOKEN.
      const setupStart = await browser.post('/api/v1/setup/start').set('Origin', ORIGIN).send(setupBody).expect(200);
      const setupUrl = new URL(setupStart.body.authorizationUrl);
      nextNonce = setupUrl.searchParams.get('nonce')!;
      const setupCb = await browser.get('/api/v1/auth/google/callback').query({ state: setupUrl.searchParams.get('state')!, code: 'valid-code' }).expect(303);
      expect(setupCb.headers.location).toBe('/manage/settings');
      const session = await browser.get('/api/v1/me').expect(200);
      expect(session.body.admin).toBe(true);
      expect(session.body.avatarUrl).toBe('https://lh3.googleusercontent.com/a/synthetic-avatar');
      expect(tokenMock).toHaveBeenCalled();
      expect(verifyMock).toHaveBeenCalledWith({ idToken: 'synthetic-id-token', audience: clientId });

      const dbSecrets = (await db.query<{ key: string; value: string }>('SELECT key, value FROM platform.secrets')).rows;
      expect(dbSecrets.find(row => row.key === 'GOOGLE_CLIENT_SECRET')?.value).toBe(localClientSecret);
      expect(dbSecrets.find(row => row.key === 'INITIAL_ADMIN_SETUP_TOKEN')).toBeUndefined();

      // Setup can only run once.
      await browser.post('/api/v1/setup/start').set('Origin', ORIGIN).send(setupBody).expect(403);

      // Login fails with 503 if GOOGLE_CLIENT_SECRET is absent from DB.
      await db.query("DELETE FROM platform.secrets WHERE key='GOOGLE_CLIENT_SECRET'");
      await otherBrowser.post('/api/v1/auth/google/start').set('Origin', ORIGIN).send({}).expect(503);
      await db.query("INSERT INTO platform.secrets(key, value, revision) VALUES('GOOGLE_CLIENT_SECRET', $1, 1)", [localClientSecret]);

      // Login rejects unadmitted accounts.
      const unadmittedStart = await otherBrowser.post('/api/v1/auth/google/start').set('Origin', ORIGIN).send({}).expect(200);
      const unadmittedUrl = new URL(unadmittedStart.body.authorizationUrl);
      nextNonce = unadmittedUrl.searchParams.get('nonce')!;
      nextSub = randomBytes(10).toString('hex');
      nextEmail = nextSub + '@gmail.com';
      const unadmittedCb = await otherBrowser.get('/api/v1/auth/google/callback').query({ state: unadmittedUrl.searchParams.get('state')!, code: 'unadmitted-code' }).expect(303);
      expect(unadmittedCb.headers.location).toBe('/sign-in?auth_error=not_admitted');

      // Login succeeds for admitted trusted account and redirects to workspace root.
      const invitedEmail = 'invited-' + randomBytes(8).toString('hex') + '@gmail.com';
      const invited = await db.query<{ id: string }>(
        'INSERT INTO platform.accounts(email,display_name,is_admin) VALUES($1,$2,false) RETURNING id',
        [invitedEmail, 'Invited Member'],
      );
      nextEmail = invitedEmail;
      nextSub = 'sub-' + invited.rows[0].id;
      const loginStart = await otherBrowser.post('/api/v1/auth/google/start').set('Origin', ORIGIN).send({}).expect(200);
      const loginUrl = new URL(loginStart.body.authorizationUrl);
      nextNonce = loginUrl.searchParams.get('nonce')!;
      const loginCb = await otherBrowser.get('/api/v1/auth/google/callback').query({ state: loginUrl.searchParams.get('state')!, code: 'login-code' }).expect(303);
      expect(loginCb.headers.location).toBe('/');
      const memberSession = await otherBrowser.get('/api/v1/me').expect(200);
      expect(memberSession.body.id).toBe(invited.rows[0].id);
      expect(memberSession.body.avatarUrl).toBe('https://lh3.googleusercontent.com/a/synthetic-avatar');

      // User can edit own profile details via PATCH /me
      await as(owner, 'patch', '/me').send({ name: 'Renamed Owner', avatarUrl: 'https://example.com/avatar.png' }).expect(200);
      const updatedMe = (await as(owner, 'get', '/me').expect(200)).body;
      expect(updatedMe).toMatchObject({ name: 'Renamed Owner', avatarUrl: 'https://example.com/avatar.png' });
      await as(owner, 'patch', '/me').send({ avatarUrl: 'javascript:alert(1)' }).expect(400);
    } finally {
      tokenMock.mockRestore();
      verifyMock.mockRestore();
      await db.query('DELETE FROM platform.oauth_attempts');
      await db.query('DELETE FROM platform.secrets');
      for (const row of originalSecrets.rows) {
        await db.query('INSERT INTO platform.secrets(key, value, revision) VALUES($1, $2, $3)', [row.key, row.value, row.revision]);
      }
      await db.query('UPDATE platform.setup SET completed=$1 WHERE singleton', [originalSetup.rows[0].completed]);
      for (const row of originalSettings.rows) await db.query('UPDATE platform.settings SET value=$1 WHERE key=$2', [JSON.stringify(row.value), row.key]);
    }
  });

  it('supports per-member repeatable tasks, per-day skip, green intensity levels, and day visibility', async () => {
    const tracker = (await as(owner, 'post', '/trackers').send({ name: 'Tasks tracker', timeZone: 'UTC' }).expect(201)).body.id;
    const path = '/trackers/' + tracker;
    await as(owner, 'post', path + '/members').send({ email: member.email }).expect(204);
    const today = trackerToday('UTC');
    const prevDate = new Date(Date.parse(today + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
    const sameMonth = prevDate.slice(0, 7) === today.slice(0, 7);

    // Owner creates 1 repeatable task starting yesterday (or today if 1st of month) + 1 one-off task
    const start = sameMonth ? prevDate : today;
    const rep = (await as(owner, 'post', path + '/tasks').send({ title: 'Daily reading', repeatable: true, assignedDate: start }).expect(201)).body;
    const oneOff = (await as(owner, 'post', path + '/tasks').send({ title: 'Write summary', repeatable: false, assignedDate: today }).expect(201)).body;

    // Member has separate task set (empty)
    const memberTasks = (await as(member, 'get', path + '/tasks').expect(200)).body;
    expect(memberTasks).toEqual([]);

    // Repeatable tasks come first
    const ownerTasks = (await as(owner, 'get', path + '/tasks').expect(200)).body;
    expect(ownerTasks[0].id).toBe(rep.id);
    expect(ownerTasks[0].repeatable).toBe(true);
    expect(ownerTasks[1].id).toBe(oneOff.id);

    // Complete 1 of 2 tasks => 50% => level 2
    await as(owner, 'put', path + '/days/' + today + '/tasks/' + rep.id).send({ status: 'done' }).expect(200);
    const dayHalf = (await as(owner, 'get', path + '/days/' + today).expect(200)).body;
    expect(dayHalf).toMatchObject({ total: 2, completed: 1, percent: 50, level: 2, visibility: 'members', locked: false });

    await as(owner, 'put', path + '/days/' + today + '/visibility').send({ visibility: 'private' }).expect(200);
    const lockedDay = (await as(member, 'get', path + '/days/' + today + '?memberId=' + owner.id).expect(200)).body;
    expect(lockedDay).toMatchObject({ locked: true, tasks: [], level: 0 });

    // Owner shares this specific day with members => member can see green level & tasks
    await as(owner, 'put', path + '/days/' + today + '/visibility').send({ visibility: 'members' }).expect(200);
    const sharedDay = (await as(member, 'get', path + '/days/' + today + '?memberId=' + owner.id).expect(200)).body;
    expect(sharedDay).toMatchObject({ locked: false, visibility: 'members', total: 2, completed: 1, percent: 50, level: 2 });

    // Skip repeatable task for that day only => remaining 1/1 = 100% (level 4)
    await as(owner, 'put', path + '/days/' + today + '/tasks/' + oneOff.id).send({ status: 'done' }).expect(200);
    await as(owner, 'put', path + '/days/' + today + '/tasks/' + rep.id).send({ status: 'skipped' }).expect(200);
    const afterSkip = (await as(owner, 'get', path + '/days/' + today).expect(200)).body;
    expect(afterSkip).toMatchObject({ total: 1, completed: 1, percent: 100, level: 4 });

    // Turn off repeatability on today: unchecked future/today disappears, previous day still shows
    await as(owner, 'put', path + '/days/' + today + '/tasks/' + rep.id).send({ status: 'open' }).expect(200);
    await as(owner, 'patch', path + '/tasks/' + rep.id).send({ repeatable: false, effectiveDate: today }).expect(200);
    const todayAfterOff = (await as(owner, 'get', path + '/days/' + today).expect(200)).body;
    expect(todayAfterOff.tasks.some((t: { id: string }) => t.id === rep.id)).toBe(false);
    if (sameMonth) {
      const prevAfterOff = (await as(owner, 'get', path + '/days/' + prevDate).expect(200)).body;
      expect(prevAfterOff.tasks.some((t: { id: string }) => t.id === rep.id)).toBe(true);
    }

    // Monthly heatmap covers 1st to last day of month
    const heatmap = (await as(owner, 'get', path + '/heatmap?month=' + today.slice(0, 7)).expect(200)).body;
    expect(heatmap.start.endsWith('-01')).toBe(true);
    expect(heatmap.cells.length).toBeGreaterThanOrEqual(28);
    expect(heatmap.cells.find((c: { date: string }) => c.date === today)).toMatchObject({ visibility: 'members', level: 4 });
  });

  it('shows the owner to active members and enforces both visibility levels', async () => {
    const tracker = (await as(owner, 'post', '/trackers').send({ name: 'Sharing settings', timeZone: 'UTC' }).expect(201)).body.id;
    const path = '/trackers/' + tracker;
    const today = trackerToday('UTC');
    const month = today.slice(0, 7);
    const roster = path + '/heatmap/members?month=' + month;
    const heatmap = path + '/heatmap?month=' + month + '&memberId=' + owner.id;
    const day = path + '/days/' + today;
    const memberDay = day + '?memberId=' + owner.id;
    const setting = path + '/months/' + month + '/visibility';
    await as(owner, 'post', path + '/members').send({ email: member.email }).expect(204);
    await as(outsider, 'get', roster).expect(404);
    await as(member, 'get', path + '/members').expect(404);
    const initialRoster = (await as(member, 'get', roster).expect(200)).body;
    expect(initialRoster).toMatchObject([{ id: owner.id }]);
    expect(initialRoster[0]).not.toHaveProperty('email');
    await as(member, 'get', heatmap).expect(200).expect(result => {
      expect(result.body.monthVisibility).toBe('members');
    });

    // The previous API created rows without a sharing flag.
    await db.query('INSERT INTO consistency.tasks(tracker_id,member_id,title,assigned_date) VALUES($1,$2,$3,$4)',
      [tracker, owner.id, 'Legacy private task', today]);
    await as(member, 'get', memberDay).expect(200).expect(result => {
      expect(result.body).toMatchObject({ locked: true, tasks: [], total: 0 });
    });
    await as(member, 'get', heatmap).expect(200).expect(result => {
      expect(result.body.cells.find((cell: { date: string }) => cell.date === today)).toMatchObject({ locked: true, total: 0 });
    });

    await as(owner, 'put', day + '/visibility').send({ visibility: 'members' }).expect(200);
    await as(member, 'get', memberDay).expect(200).expect(result => {
      expect(result.body).toMatchObject({ locked: false, tasks: [{ title: 'Legacy private task' }] });
    });
    await as(member, 'put', setting).send({ visibility: 'private', memberId: owner.id }).expect(400);
    await as(member, 'put', setting).send({ visibility: 'private' }).expect(200);
    await as(member, 'get', heatmap).expect(200);
    await as(owner, 'put', setting).send({ visibility: 'private' }).expect(200);
    await as(member, 'get', roster).expect(200, []);
    await as(member, 'get', heatmap).expect(404);
    await as(member, 'get', memberDay).expect(200).expect(result => {
      expect(result.body).toMatchObject({ locked: true, tasks: [], total: 0 });
    });
    await as(owner, 'get', heatmap).expect(200).expect(result => {
      expect(result.body.monthVisibility).toBe('private');
    });

    await as(owner, 'put', day + '/visibility').send({ visibility: 'private' }).expect(200);
    await as(owner, 'put', setting).send({ visibility: 'members' }).expect(200);
    await as(member, 'get', heatmap).expect(200);
    await as(member, 'get', memberDay).expect(200).expect(result => {
      expect(result.body).toMatchObject({ locked: true, tasks: [], total: 0 });
    });
  });

  it('scopes chat to active tracker members and records one durable outbox event per send or access change', async () => {
    const owner = await fixture();
    const member = await fixture();
    const tracker = (await as(owner, 'post', '/trackers').send({ name: 'Chat test tracker', timeZone: 'UTC' }).expect(201)).body.id;
    const trackerMembers = '/trackers/' + tracker + '/members';
    const create = { trackerId: tracker, memberId: member.id };
    const chat = '/chat/conversations';
    const settingPath = '/admin/settings/CHAT_ENABLED';
    const settings = (await as(admin, 'get', '/admin/settings').expect(200)).body as { key: string; revision: number }[];
    const setting = settings.find(item => item.key === 'CHAT_ENABLED')!;
    await as(owner, 'post', chat).send(create).expect(404);
    const enabled = (await as(admin, 'patch', settingPath).send({ value: true, revision: setting.revision }).expect(200)).body;
    try {
      await as(owner, 'post', chat).send(create).expect(404);
      await as(owner, 'post', trackerMembers).send({ email: member.email }).expect(204);
      await as(owner, 'post', trackerMembers).send({ email: member.email }).expect(204);
      const [first, second] = await Promise.all([
        as(owner, 'post', chat).send(create).expect(201),
        as(member, 'post', chat).send({ trackerId: tracker, memberId: owner.id }).expect(201),
      ]);
      expect(first.body.id).toBe(second.body.id);
      const path = chat + '/' + first.body.id;
      const message = { clientMessageId: randomUUID(), body: 'Chat test message' };
      await as(outsider, 'get', path + '/messages').expect(404);
      await as(admin, 'post', path + '/messages').send(message).expect(404);
      const sends = await Promise.all([
        as(owner, 'post', path + '/messages').send(message).expect(201),
        as(owner, 'post', path + '/messages').send(message).expect(201),
      ]);
      expect(sends[0].body).toEqual(sends[1].body);
      await as(member, 'get', '/inbox/summary').expect(200).expect(result => {
        expect(result.body).toMatchObject({
          unread: 2, types: [
            { type: 'CHAT', items: [{ id: first.body.id, unread: true }] },
            { type: 'CONSISTENCY', items: [{ title: 'Tracker access granted' }] },
          ],
        });
      });
      const notices = (await as(member, 'get', '/inbox/items?type=CONSISTENCY').expect(200)).body;
      const notice = notices.items.find((item: { trackerId: string }) => item.trackerId === tracker);
      await as(outsider, 'patch', '/inbox/items/' + notice.id).send({ action: 'read' }).expect(404);
      await as(member, 'patch', '/inbox/items/' + notice.id).send({ action: 'read' }).expect(200);
      await as(member, 'get', '/inbox/items?type=CONSISTENCY').expect(200).expect(result => {
        expect(result.body.items.find((item: { id: string }) => item.id === notice.id)).toMatchObject({ unread: false });
      });
      await as(owner, 'post', path + '/messages').send({ ...message, body: 'Different' }).expect(409);
      const cursor = (await as(owner, 'get', path + '/messages').expect(200)).body.nextAfter;
      await as(member, 'post', path + '/messages').send({ clientMessageId: randomUUID(), body: 'Reply' }).expect(201);
      await as(member, 'get', path + '/messages').expect(200).expect(result => {
        expect(result.body.items.map((item: { body: string }) => item.body)).toEqual(['Chat test message', 'Reply']);
      });
      await as(member, 'get', path + '/messages?after=' + cursor).expect(400);
      await as(owner, 'get', path + '/messages?after=' + cursor).expect(200).expect(result => {
        expect(result.body.items).toMatchObject([{ sequence: 2, body: 'Reply' }]);
      });
      await as(owner, 'put', path + '/read').send({ sequence: 2 }).expect(200, { sequence: 2 });
      await as(owner, 'put', path + '/read').send({ sequence: 1 }).expect(200, { sequence: 2 });
      const changingMembership = await db.connect();
      try {
        await changingMembership.query('BEGIN');
        await changingMembership.query(
          'SELECT 1 FROM consistency.memberships WHERE tracker_id=$1 AND account_id=$2 FOR UPDATE',
          [tracker, member.id],
        );
        await as(owner, 'get', path + '/messages').expect(409);
      } finally {
        await changingMembership.query('ROLLBACK');
        changingMembership.release();
      }
      await as(owner, 'delete', trackerMembers + '/' + member.id).expect(204);
      await as(owner, 'delete', trackerMembers + '/' + member.id).expect(204);
      await as(member, 'get', path + '/messages').expect(404);
      await as(owner, 'get', path + '/messages').expect(404);
      const events = await db.query(
        'SELECT event_key,count(*)::int AS count FROM notifications.outbox_events WHERE tracker_id=$1 GROUP BY event_key ORDER BY event_key',
        [tracker],
      );
      expect(events.rows).toEqual([
        { event_key: 'CHAT_MESSAGE_CREATED', count: 2 },
        { event_key: 'TRACKER_ACCESS_GRANTED', count: 1 },
        { event_key: 'TRACKER_ACCESS_REMOVED', count: 1 },
      ]);
    } finally {
      await as(admin, 'patch', settingPath).send({ value: false, revision: enabled.revision }).expect(200);
    }
  });
});
