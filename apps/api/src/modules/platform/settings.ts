import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { SETTING_KEYS as K, MAX_TRANSPORT_BYTES } from '@dblue/constants';
import { z } from 'zod';
import { Database } from '../../database/database';

export const GOOGLE_ID = z.string().min(15).max(255).regex(/^[a-z0-9-]+\.apps\.googleusercontent\.com$/);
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
