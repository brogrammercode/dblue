import { randomUUID } from 'node:crypto';
import { SECRET_KEYS, SETTING_KEYS as K } from '@dblue/constants';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { Database } from '../../src/database/database';
import { NotificationDelivery } from '../../src/modules/notifications/delivery';
import { enqueueNotification, NOTIFICATION_EVENT } from '../../src/modules/notifications/outbox';
import { SecretsService } from '../../src/modules/platform/secrets';
import { SettingsService } from '../../src/modules/platform/settings';

const transports = vi.hoisted(() => ({
  mail: vi.fn<(payload: unknown) => Promise<object>>().mockResolvedValue({}),
  push: vi.fn<(payload: unknown) => Promise<string>>().mockResolvedValue('mock-message-id'),
}));
vi.mock('nodemailer', () => ({ createTransport: () => ({ sendMail: transports.mail, close: () => {} }) }));
vi.mock('firebase-admin/app', () => ({ cert: () => ({}), initializeApp: () => ({}), deleteApp: async () => {} }));
vi.mock('firebase-admin/messaging', () => ({ getMessaging: () => ({ send: transports.push }) }));

const database = new Database();

beforeAll(() => {
  const url = new URL(process.env.DATABASE_URL ?? 'postgres://invalid');
  if (!['localhost', '127.0.0.1'].includes(url.hostname) || url.pathname !== '/dblue_test') {
    throw new Error('Delivery tests require the isolated local dblue_test database.');
  }
});
afterAll(() => database.onModuleDestroy());

it('dispatches accepted configured deliveries once and keeps revoked access out of both transports', async () => {
  const origin = 'https://web.example.test';
  const makeAccount = async () => {
    const marker = randomUUID();
    const email = marker + '@example.test';
    const { rows } = await database.query<{ id: string }>(
      'INSERT INTO platform.accounts(email,display_name,google_sub) VALUES($1,$2,$3) RETURNING id', [email, 'Delivery fixture', marker],
    );
    return { id: rows[0].id, email, device: randomUUID(), token: 'mock-' + marker };
  };
  const owner = await makeAccount();
  const member = await makeAccount();
  const revoked = await makeAccount();
  const { rows } = await database.query<{ id: string }>(
    "INSERT INTO consistency.trackers(owner_id,name,time_zone) VALUES($1,'Delivery test','UTC') RETURNING id", [owner.id],
  );
  const trackerId = rows[0].id;
  for (const recipient of [member, revoked]) {
    await database.transaction(async client => {
      await client.query('INSERT INTO consistency.memberships(tracker_id,account_id) VALUES($1,$2)', [trackerId, recipient.id]);
      await client.query('INSERT INTO notifications.preferences(account_id,email,push) VALUES($1,true,true)', [recipient.id]);
      await client.query('INSERT INTO notifications.push_devices(installation_id,account_id,token) VALUES($1,$2,$3)', [recipient.device, recipient.id, recipient.token]);
      await enqueueNotification(client, { type: NOTIFICATION_EVENT.TRACKER_ACCESS_GRANTED, sourceId: randomUUID(), trackerId, recipientId: recipient.id });
    });
  }
  await database.query('UPDATE consistency.memberships SET active=false WHERE tracker_id=$1 AND account_id=$2', [trackerId, revoked.id]);
  const settings = new SettingsService(database);
  vi.spyOn(settings, 'read').mockResolvedValue({
    ...await settings.read(true),
    [K.APPROVED_ORIGINS]: [origin],
    [K.NOTIFY_WEB_ORIGIN]: origin,
    [K.NOTIFY_EMAIL_ENABLED]: true, [K.NOTIFY_PUSH_ENABLED]: true,
    [K.NOTIFY_GMAIL_ADDRESS]: 'mock@gmail.com',
    [K.NOTIFY_FIREBASE_CONFIG]: JSON.stringify({ projectId: 'dblue-test', apiKey: 'testing-key', appId: 'testing-app', messagingSenderId: '12345' }),
  });
  const secrets = new SecretsService(database);
  vi.spyOn(secrets, 'read').mockImplementation(async key => key === SECRET_KEYS.NOTIFY_GMAIL_PASSWORD
    ? 'test-app-password' : JSON.stringify({ project_id: 'dblue-test', client_email: 'test@example.test', private_key: 'mock' }));

  const delivery = new NotificationDelivery(database, settings, secrets);
  try {
    await delivery.run(new AbortController().signal);
    await delivery.run(new AbortController().signal);
    const mail = transports.mail.mock.calls.filter(([payload]) => (payload as { to?: string }).to === member.email);
    const push = transports.push.mock.calls.filter(([payload]) => (payload as { token?: string }).token === member.token);
    expect(mail).toHaveLength(1);
    expect(mail[0][0]).toHaveProperty('html', expect.stringContaining(origin + '/inbox'));
    expect(mail[0][0]).not.toHaveProperty('text');
    expect(push).toHaveLength(1);
    expect(push[0][0]).toMatchObject({ data: { path: '/inbox', title: 'Dblue update' } });
    const persisted = await database.query(
      'SELECT d.channel,d.status,e.recipient_id FROM notifications.deliveries d JOIN notifications.outbox_events e ON e.id=d.event_id WHERE e.tracker_id=$1 ORDER BY d.channel',
      [trackerId],
    );
    expect(persisted.rows).toEqual([
      { channel: 'email', status: 'accepted', recipient_id: member.id },
      { channel: 'push', status: 'accepted', recipient_id: member.id },
    ]);
  } finally {
    await database.query('UPDATE notifications.preferences SET email=false,push=false WHERE account_id=ANY($1::uuid[])', [[member.id, revoked.id]]);
  }
});
