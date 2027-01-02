import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { SECRET_KEYS as K } from '@dblue/constants';
import { z } from 'zod';
import { Database } from '../../database/database';

const secretRegistry = {
  [K.NOTIFY_GMAIL_PASSWORD]: {
    category: 'Notifications', label: 'Gmail app password', schema: z.string().trim().min(16).max(64), writeOnly: true,
  },
  [K.NOTIFY_FIREBASE_CREDENTIAL]: {
    category: 'Notifications', label: 'Firebase service account JSON', writeOnly: true,
    schema: z.string().max(12000).refine(value => {
      try {
        return z.object({ project_id: z.string().min(1), client_email: z.email(), private_key: z.string().min(64) }).safeParse(JSON.parse(value)).success;
      } catch { return false; }
    }),
  },
  [K.SCHEDULED_JOBS_TRIGGER_SECRET]: {
    category: 'Scheduled jobs', label: 'Scheduler trigger credential', schema: z.string().min(32).max(256), writeOnly: true,
  },
  [K.GOOGLE_CLIENT_SECRET]: {
    category: 'Identity',
    label: 'Google client secret',
    schema: z.string().trim().min(10).max(512),
  },
  [K.INITIAL_ADMIN_SETUP_TOKEN]: {
    category: 'Setup',
    label: 'One-time setup secret',
    schema: z.string().trim().min(32).max(256),
  },
};

export type SecretKey = keyof typeof secretRegistry;
type SecretRow = { key: SecretKey; value: string; revision: number };
type SecretMetaRow = { key: SecretKey; revision: number };

@Injectable()
export class SecretsService {
  private cached?: { values: Partial<Record<SecretKey, string>>; expires: number };

  constructor(private readonly db: Database) {}

  async read(key: SecretKey, current = false): Promise<string | null> {
    if (!current && this.cached && this.cached.expires > Date.now()) {
      return this.cached.values[key] ?? null;
    }
    const { rows } = await this.db.query<Pick<SecretRow, 'key' | 'value'>>('SELECT key, value FROM platform.secrets');
    const values = Object.fromEntries(rows.map(row => [row.key, row.value])) as Partial<Record<SecretKey, string>>;
    this.cached = { values, expires: Date.now() + 1500 };
    return values[key] ?? null;
  }

  invalidate() {
    this.cached = undefined;
  }

  async list() {
    const { rows } = await this.db.query<SecretMetaRow>('SELECT key, revision FROM platform.secrets ORDER BY key');
    const byKey = new Map(rows.map(row => [row.key, row]));
    return (Object.keys(secretRegistry) as SecretKey[]).map(key => {
      const existing = byKey.get(key);
      return {
        key,
        category: secretRegistry[key].category,
        label: secretRegistry[key].label,
        configured: Boolean(existing),
        revision: existing?.revision ?? 0,
        writeOnly: true,
      };
    });
  }

  async set(actor: string, key: string, rawValue: unknown, expectedRevision: number) {
    if (!Object.prototype.hasOwnProperty.call(secretRegistry, key)) {
      throw new NotFoundException('Secret not found.');
    }
    const name = key as SecretKey;
    const parsed = secretRegistry[name].schema.safeParse(rawValue);
    if (!parsed.success) {
      throw new BadRequestException('Invalid value for this secret.');
    }
    const saved = await this.db.transaction(async client => {
      const { rows } = await client.query<SecretMetaRow>(
        'SELECT key, revision FROM platform.secrets WHERE key=$1 FOR UPDATE',
        [name],
      );
      const currentRevision = rows[0]?.revision ?? 0;
      if (currentRevision !== expectedRevision) {
        throw new ConflictException('This credential changed. Reload it before saving.');
      }
      const nextRevision = currentRevision + 1;
      await client.query(
        `INSERT INTO platform.secrets(key, value, revision, updated_at)
         VALUES($1, $2, $3, now())
         ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value, revision=EXCLUDED.revision, updated_at=now()`,
        [name, parsed.data, nextRevision],
      );
      // Never persist secret values in audit history.
      await client.query(
        'INSERT INTO platform.audit(actor_id, action, target, details) VALUES($1, $2, $3, $4)',
        [actor, 'secret.update', name, JSON.stringify({ configured: true, revision: nextRevision })],
      );
      return { key: name, configured: true, revision: nextRevision };
    });
    this.invalidate();
    return saved;
  }
}
