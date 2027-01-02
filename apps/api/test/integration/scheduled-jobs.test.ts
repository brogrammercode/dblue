import { randomBytes, randomInt } from 'node:crypto';
import { createRequire } from 'node:module';
import type { INestApplication } from '@nestjs/common';
import { SECRET_KEYS, SETTING_KEYS as K } from '@dblue/constants';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Database } from '../../src/database/database';
import { SettingsService } from '../../src/modules/platform/settings';
import { ScheduledJob, ScheduledJobRunner } from '../../src/modules/scheduled-jobs/scheduled-jobs';

const database = new Database();
const settings = new SettingsService(database);
const runner = new ScheduledJobRunner(database, settings);
const ENABLED = K.SCHEDULED_JOBS_ENABLED;
const compiled = createRequire(__filename);

function occurrence() {
  // Each invocation targets a distinct test occurrence without deleting history.
  const at = new Date(Date.UTC(2040, 0, randomInt(1, 100_000)));
  return { scheduledAt: at };
}

async function setEnabled(value: boolean) {
  await database.query('UPDATE platform.settings SET value=$1 WHERE key=$2', [JSON.stringify(value), ENABLED]);
}

beforeAll(() => {
  const url = new URL(process.env.DATABASE_URL ?? 'postgres://invalid');
  if (!['localhost', '127.0.0.1'].includes(url.hostname) || url.pathname !== '/dblue_test') {
    throw new Error('Scheduled job tests require the isolated local dblue_test database.');
  }
});

afterAll(async () => { await database.onModuleDestroy(); });

describe('the shared scheduled job runner', () => {
  it('authenticates the trigger route and hands one occurrence to the job runner', async () => {
    const key = SECRET_KEYS.SCHEDULED_JOBS_TRIGGER_SECRET;
    const previous = (await database.query<{ value: string }>('SELECT value FROM platform.secrets WHERE key=$1', [key])).rows[0];
    const secret = randomBytes(32).toString('hex');
    const invocation = occurrence();
    const now = vi.spyOn(Date, 'now').mockReturnValue(invocation.scheduledAt.getTime());
    let app: INestApplication | undefined;
    try {
      await database.query('INSERT INTO platform.secrets(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value', [key, secret]);
      await setEnabled(true);
      const { createApp } = compiled('../../dist/bootstrap.js') as { createApp: () => Promise<INestApplication> };
      app = await createApp();
      await app.init();
      const path = '/api/v1/internal/scheduled-jobs/trigger';
      const body = { scheduledAt: invocation.scheduledAt.toISOString() };
      const call = () => request(app!.getHttpServer()).post(path).send(body);
      await call().expect(401);
      await call().set('Authorization', 'Bearer ' + secret).expect(200).expect(result => {
        expect(result.body.status).toBe('succeeded');
      });
      await call().set('Authorization', 'Bearer ' + secret).expect(200, { status: 'already-claimed' });
    } finally {
      now.mockRestore();
      await app?.close();
      await setEnabled(false);
      if (previous) await database.query('UPDATE platform.secrets SET value=$2 WHERE key=$1', [key, previous.value]);
      else await database.query('DELETE FROM platform.secrets WHERE key=$1', [key]);
    }
  });
  it('keeps one daily claim and runs independent jobs even when a prerequisite fails', async () => {
    const invocation = occurrence();
    const now = vi.spyOn(Date, 'now').mockReturnValue(invocation.scheduledAt.getTime());
    const prepare = vi.fn(async () => { throw new Error('simulated failure'); });
    const deliver = vi.fn(async () => {});
    const cleanup = vi.fn(async () => {});
    const jobs: ScheduledJob[] = [
      { key: 'PREPARE', execute: prepare },
      { key: 'DELIVER', prerequisites: ['PREPARE'], execute: deliver },
      { key: 'CLEANUP', execute: cleanup },
    ];
    try {
      await setEnabled(true);
      const results = await Promise.all([runner.run(invocation, jobs), runner.run(invocation, jobs)]);
      expect(results.map(result => result.status).sort()).toEqual(['already-claimed', 'partial']);
      expect(prepare).toHaveBeenCalledTimes(1);
      expect(cleanup).toHaveBeenCalledTimes(1);
      expect(deliver).not.toHaveBeenCalled();
      const date = invocation.scheduledAt.toISOString().slice(0, 10);
      const stored = await database.query('SELECT status,outcomes FROM platform.scheduled_job_runs WHERE run_date=$1', [date]);
      expect(stored.rows).toEqual([{
        status: 'partial',
        outcomes: { PREPARE: 'failed', DELIVER: 'blocked', CLEANUP: 'succeeded' },
      }]);
    } finally {
      now.mockRestore();
      await setEnabled(false);
    }
  });

  it('skips disabled, stale and incorrectly scheduled invocations and rejects a dependency cycle', async () => {
    const invocation = occurrence();
    const now = vi.spyOn(Date, 'now').mockReturnValue(invocation.scheduledAt.getTime());
    const execute = vi.fn(async () => {});
    const jobs = [{ key: 'FIRST', execute }];
    try {
      expect(await runner.run(invocation, jobs)).toEqual({ status: 'disabled' });
      await setEnabled(true);
      expect(await runner.run({ scheduledAt: new Date('2000-01-01') }, jobs)).toEqual({ status: 'stale' });
      now.mockReturnValue(invocation.scheduledAt.getTime() + 60_000);
      const wrongTime = { scheduledAt: new Date(now()) };
      expect(await runner.run(wrongTime, jobs)).toEqual({ status: 'unexpected-time' });
      await expect(runner.run(invocation, [{ ...jobs[0], prerequisites: ['FIRST'] }])).rejects.toThrow('acyclic');
      expect(execute).not.toHaveBeenCalled();
    } finally {
      now.mockRestore();
      await setEnabled(false);
    }
  });
});
