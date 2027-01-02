import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { SETTING_KEYS as K, MAX_TRANSPORT_BYTES } from '@dblue/constants';
import { z } from 'zod';
import { Database } from '../../database/database';

export const GOOGLE_ID = z.string().min(15).max(255).regex(/^[a-z0-9-]+\.apps\.googleusercontent\.com$/);
const JOB_TIME_ZONE = z.string().min(1).max(90).refine(value => {
  if (/^[+-]/.test(value)) return false;
  try { new Intl.DateTimeFormat('en-US', { timeZone: value }); return true; } catch { return false; }
});
export const CHAT_MESSAGE_LIMIT = 10_000;
export const FIREBASE_WEB_CONFIG = z.strictObject({
  projectId: z.string().regex(/^[a-z][a-z0-9-]{4,62}$/),
  apiKey: z.string().min(10).max(200),
  appId: z.string().min(10).max(200),
  messagingSenderId: z.string().regex(/^\d{1,30}$/),
});
export const ORIGIN_LIST = z.array(z.string().max(200).refine((value) => {
  try {
    const url = new URL(value);
    return url.origin === value && (url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === 'localhost'));
  } catch { return false; }
})).min(1).max(12);

const registry = {
  [K.GOOGLE_CLIENT_ID]: { category: 'Identity', label: 'Google client ID', schema: GOOGLE_ID },
  [K.APPROVED_ORIGINS]: { category: 'Identity', label: 'Approved origins', schema: ORIGIN_LIST },
  [K.TRACKER_ENABLED]: { category: 'Workspace', label: 'Enable Consistency Tracker', schema: z.boolean() },
  [K.SCHEDULED_JOBS_ENABLED]: { category: 'Scheduled jobs', label: 'Enable scheduled jobs', schema: z.boolean() },
  [K.SCHEDULED_JOBS_TIME]: { category: 'Scheduled jobs', label: 'Daily time (24-hour)', schema: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/) },
  [K.SCHEDULED_JOBS_TIME_ZONE]: { category: 'Scheduled jobs', label: 'Schedule time zone (IANA)', schema: JOB_TIME_ZONE },
  [K.SCHEDULED_JOBS_CONCURRENCY]: { category: 'Scheduled jobs', label: 'Maximum concurrent jobs', schema: z.number().int().min(1).max(3) },
  [K.SCHEDULED_JOBS_BUDGET_MS]: { category: 'Scheduled jobs', label: 'Run budget (ms)', schema: z.number().int().min(1000).max(60000) },
  [K.CHAT_ENABLED]: { category: 'Chat', label: 'Enable tracker chat', schema: z.boolean() },
  [K.CHAT_MAX_MESSAGE_LENGTH]: { category: 'Chat', label: 'Maximum message length', schema: z.number().int().min(1).max(CHAT_MESSAGE_LIMIT) },
  [K.CHAT_SENDS_PER_MINUTE]: { category: 'Chat', label: 'Messages per account per minute', schema: z.number().int().min(1).max(120) },
  [K.CHAT_POLL_MS]: { category: 'Chat', label: 'Open chat refresh interval (ms)', schema: z.number().int().min(3000).max(60000) },
  [K.INBOX_POLL_MS]: { category: 'Notifications', label: 'Inbox refresh interval (ms)', schema: z.number().int().min(10000).max(300000) },
  [K.NOTIFY_EMAIL_ENABLED]: { category: 'Notifications', label: 'Enable Gmail delivery', schema: z.boolean() },
  [K.NOTIFY_PUSH_ENABLED]: { category: 'Notifications', label: 'Enable Firebase push', schema: z.boolean() },
  [K.NOTIFY_BATCH_SIZE]: { category: 'Notifications', label: 'Delivery batch size', schema: z.number().int().min(1).max(25) },
  [K.NOTIFY_EVENT_TTL_HOURS]: { category: 'Notifications', label: 'Delivery expiry (hours)', schema: z.number().int().min(1).max(168) },
  [K.NOTIFY_RETRY_LIMIT]: { category: 'Notifications', label: 'Push attempt limit', schema: z.number().int().min(1).max(5) },
  [K.NOTIFY_WEB_ORIGIN]: { category: 'Notifications', label: 'Web origin for notification links', schema: z.union([z.literal(''), ORIGIN_LIST.element.refine(value => value.startsWith('https://'))]) },
  [K.NOTIFY_GMAIL_ADDRESS]: { category: 'Notifications', label: 'Gmail sender address', schema: z.union([z.literal(''), z.email().refine(value => /@gmail\.com$/i.test(value))]) },
  [K.NOTIFY_FIREBASE_CONFIG]: { category: 'Notifications', label: 'Firebase public Web configuration (JSON)', schema: z.string().max(1000).refine(value => {
    try { return value === '' || FIREBASE_WEB_CONFIG.safeParse(JSON.parse(value)).success; } catch { return false; }
  }) },
  [K.NOTIFY_FIREBASE_VAPID]: { category: 'Notifications', label: 'Firebase Web Push public key', schema: z.string().regex(/^([\w-]{40,180})?$/) },
  [K.LIST_BATCH_SIZE]: { category: 'Data and lists', label: 'Default batch size', schema: z.number().int().min(1).max(100) },
  [K.MAX_LIST_BATCH_SIZE]: { category: 'Data and lists', label: 'Maximum batch size', schema: z.number().int().min(1).max(100) },
  [K.REQUEST_CONCURRENCY]: { category: 'Browser performance', label: 'Parallel requests', schema: z.number().int().min(2).max(3) },
  [K.WORKSPACE_STALE_MS]: { category: 'Browser performance', label: 'Workspace freshness (ms)', schema: z.number().int().min(0).max(3600000) },
  [K.TRACKER_STALE_MS]: { category: 'Browser performance', label: 'Tracker freshness (ms)', schema: z.number().int().min(0).max(3600000) },
  [K.QUERY_RETENTION_MS]: { category: 'Browser performance', label: 'Cache retention (ms)', schema: z.number().int().min(1000).max(7200000) },
  [K.JSON_PAYLOAD_BYTES]: { category: 'Security', label: 'JSON body limit (bytes)', schema: z.number().int().min(4096).max(MAX_TRANSPORT_BYTES) },
  [K.AUTH_RATE_LIMIT]: { category: 'Security', label: 'Sign-in attempts per minute', schema: z.number().int().min(5).max(120) },
  [K.SESSION_IDLE_MINUTES]: { category: 'Security', label: 'Session idle time (minutes)', schema: z.number().int().min(5).max(1440) },
  [K.SESSION_MAX_HOURS]: { category: 'Security', label: 'Session duration (hours)', schema: z.number().int().min(1).max(72) },
};

export type SettingKey = keyof typeof registry;
type Values = { [Key in SettingKey]: z.infer<(typeof registry)[Key]['schema']> };
type SettingRow = { key: SettingKey; value: unknown; revision: number };

@Injectable()
export class SettingsService {
  private cached?: { values: Values; expires: number };
  constructor(private readonly db: Database) {}

  async read(current = false): Promise<Values> {
    if (!current && this.cached && this.cached.expires > Date.now()) return this.cached.values;
    const { rows } = await this.db.query<SettingRow>('SELECT key, value, revision FROM platform.settings');
    const values = Object.fromEntries(rows.map(row => [row.key, row.value])) as Values;
    this.cached = { values, expires: Date.now() + 1500 };
    return values;
  }

  invalidate() { this.cached = undefined; }

  async list() {
    const { rows } = await this.db.query<SettingRow>('SELECT key, value, revision FROM platform.settings ORDER BY key');
    return rows.map(row => ({ ...row, category: registry[row.key].category, label: registry[row.key].label }));
  }

  async update(actor: string, key: string, next: unknown, revision: number, origin: string | undefined) {
    if (!Object.prototype.hasOwnProperty.call(registry, key)) throw new NotFoundException('Setting not found.');
    const name = key as SettingKey;
    const result = registry[name].schema.safeParse(next);
    if (!result.success) throw new BadRequestException('Invalid value for this setting.');
    const saved = await this.db.transaction(async client => {
      const { rows } = await client.query<SettingRow>('SELECT key,value,revision FROM platform.settings ORDER BY key FOR UPDATE');
      const previous = rows.find(row => row.key === name);
      if (!previous || previous.revision !== revision) throw new ConflictException('This setting changed. Reload it before saving.');
      const all = { ...Object.fromEntries(rows.map(row => [row.key, row.value])), [name]: result.data } as Values;
      if (all.LIST_BATCH_SIZE > all.MAX_LIST_BATCH_SIZE || all.QUERY_RETENTION_MS < Math.max(all.TRACKER_STALE_MS, all.WORKSPACE_STALE_MS)
        || all.SESSION_IDLE_MINUTES > all.SESSION_MAX_HOURS * 60) throw new BadRequestException('The value conflicts with a related setting.');
      if (name === K.APPROVED_ORIGINS && (!origin || !all.APPROVED_ORIGINS.includes(origin))) {
        throw new BadRequestException('Keep your current admin origin approved.');
      }
      if (name === K.GOOGLE_CLIENT_ID) throw new BadRequestException('The identity audience is fixed during v1 setup.');
      const revisionNext = previous.revision + 1;
      await client.query('UPDATE platform.settings SET value=$2, revision=$3 WHERE key=$1', [name, JSON.stringify(result.data), revisionNext]);
      await client.query('INSERT INTO platform.audit(actor_id, action, target, details) VALUES($1,$2,$3,$4)', [
        actor, 'setting.update', name, JSON.stringify({ previous: previous.value, value: result.data, revision: revisionNext }),
      ]);
      return { key: name, value: result.data, revision: revisionNext };
    });
    this.invalidate();
    return saved;
  }
}
