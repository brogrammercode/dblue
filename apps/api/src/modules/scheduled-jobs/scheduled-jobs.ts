import { Injectable, Logger, Module } from '@nestjs/common';
import { SETTING_KEYS as K } from '@dblue/constants';
import { Database, DatabaseModule } from '../../database/database';
import { AuthModule } from '../auth/auth';
import { SettingsService } from '../platform/settings';

const MAX_OCCURRENCE_AGE_MS = 24 * 60 * 60 * 1000;
const LEASE_SETTLEMENT_MS = 15_000;
const JOB_KEY = /^[A-Z][A-Z0-9_]{0,62}$/;
const RUN_SETTING_KEYS = [
  K.SCHEDULED_JOBS_ENABLED, K.SCHEDULED_JOBS_TIME, K.SCHEDULED_JOBS_TIME_ZONE,
  K.SCHEDULED_JOBS_CONCURRENCY, K.SCHEDULED_JOBS_BUDGET_MS,
] as const;
type RunSettings = Pick<Awaited<ReturnType<SettingsService['read']>>, typeof RUN_SETTING_KEYS[number]>;
const OUTCOME = {
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
  BLOCKED: 'blocked',
  DEFERRED: 'deferred',
} as const;

type JobOutcome = typeof OUTCOME[keyof typeof OUTCOME];
type Occurrence = { scheduledAt: Date };
type JobContext = Occurrence & { runDate: string; signal: AbortSignal };
export type ScheduledJob = {
  key: string;
  prerequisites?: readonly string[];
  execute: (context: JobContext) => Promise<void>;
};

function indexJobs(jobs: readonly ScheduledJob[]) {
  const registry = new Map(jobs.map(job => [job.key, job]));
  if (registry.size !== jobs.length) throw new Error('Scheduled job keys must be unique.');
  const checked = new Set<string>();
  const visiting = new Set<string>();
  function visit(key: string) {
    if (checked.has(key)) return;
    if (visiting.has(key)) throw new Error('Scheduled job dependencies must be acyclic.');
    const job = registry.get(key);
    if (!job || !JOB_KEY.test(key)) throw new Error('Invalid scheduled job key or dependency.');
    visiting.add(key);
    for (const dependency of job.prerequisites ?? []) visit(dependency);
    visiting.delete(key);
    checked.add(key);
  }
  for (const key of registry.keys()) visit(key);
  return registry;
}

function localOccurrence(at: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(at);
  const { year, month, day, hour, minute } = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return { date: `${year}-${month}-${day}`, time: `${hour}:${minute}` };
}

@Injectable()
export class ScheduledJobRunner {
  private readonly logger = new Logger(ScheduledJobRunner.name);

  constructor(private readonly database: Database, private readonly settings: SettingsService) {}

  // Only an authenticated scheduler adapter may call this service.
  async run(occurrence: Occurrence, jobs: readonly ScheduledJob[]) {
    const age = Date.now() - occurrence.scheduledAt.getTime();
    if (!Number.isFinite(age) || age < 0 || age >= MAX_OCCURRENCE_AGE_MS) return { status: 'stale' as const };

    const settings = await this.settings.read(true);
    if (settings[K.SCHEDULED_JOBS_ENABLED] !== true) return { status: 'disabled' as const };
    const local = localOccurrence(occurrence.scheduledAt, settings[K.SCHEDULED_JOBS_TIME_ZONE]);
    if (local.time !== settings[K.SCHEDULED_JOBS_TIME]) return { status: 'unexpected-time' as const };
    const remaining = indexJobs(jobs);
    if (!remaining.size) return { status: 'empty' as const };

    const budget = settings[K.SCHEDULED_JOBS_BUDGET_MS];
    const lease = await this.claim(local.date, occurrence.scheduledAt, settings);
    if (!lease) return { status: 'already-claimed' as const };

    const context = { ...occurrence, runDate: local.date, signal: AbortSignal.timeout(budget) };
    const outcomes = new Map<string, JobOutcome>();
    while (remaining.size && !context.signal.aborted) {
      const ready = [...remaining.values()].filter(job => (job.prerequisites ?? []).every(key => outcomes.has(key)));
      const batch = ready.slice(0, settings[K.SCHEDULED_JOBS_CONCURRENCY]);
      const results = await Promise.all(batch.map(async job => {
        const blocked = (job.prerequisites ?? []).some(key => outcomes.get(key) !== OUTCOME.SUCCEEDED);
        if (blocked) return OUTCOME.BLOCKED;
        try {
          await job.execute(context);
          return OUTCOME.SUCCEEDED;
        } catch {
          // Handler errors can contain provider or recipient details. Record identifiers only.
          this.logger.warn({ jobKey: job.key, runDate: context.runDate });
          return context.signal.aborted ? OUTCOME.DEFERRED : OUTCOME.FAILED;
        }
      }));
      batch.forEach((job, index) => {
        outcomes.set(job.key, results[index]);
        remaining.delete(job.key);
      });
    }
    for (const key of remaining.keys()) outcomes.set(key, OUTCOME.DEFERRED);
    const status = [...outcomes.values()].every(value => value === OUTCOME.SUCCEEDED) ? 'succeeded' : 'partial';
    const completed = await this.database.query(
      `UPDATE platform.scheduled_job_runs
       SET status=$3, outcomes=$4, completed_at=clock_timestamp()
       WHERE run_date=$1 AND lease_id=$2 AND status='running' AND lease_expires_at > clock_timestamp()`,
      [local.date, lease, status, JSON.stringify(Object.fromEntries(outcomes))],
    );
    return { status: completed.rowCount === 1 ? status : 'lease-lost', runDate: local.date } as const;
  }

  private async claim(runDate: string, scheduledAt: Date, settings: RunSettings) {
    return this.database.transaction(async client => {
      // Serialize claims without holding a database lock while executing handlers.
      const current = await client.query<{ key: keyof RunSettings; value: unknown }>(
        'SELECT key,value FROM platform.settings WHERE key=ANY($1) ORDER BY key FOR UPDATE', [RUN_SETTING_KEYS],
      );
      if (current.rows.length !== RUN_SETTING_KEYS.length || current.rows.some(row => row.value !== settings[row.key])) return null;
      await client.query(
        `UPDATE platform.scheduled_job_runs SET status='interrupted', completed_at=clock_timestamp()
         WHERE status='running' AND lease_expires_at <= clock_timestamp()`,
      );
      const claimed = await client.query<{ lease_id: string }>(
        `INSERT INTO platform.scheduled_job_runs (run_date, scheduled_at, lease_expires_at)
         VALUES ($1,$2,clock_timestamp() + $3::int * interval '1 millisecond')
         ON CONFLICT DO NOTHING
         RETURNING lease_id`,
        [runDate, scheduledAt, settings[K.SCHEDULED_JOBS_BUDGET_MS] + LEASE_SETTLEMENT_MS],
      );
      return claimed.rows[0]?.lease_id ?? null;
    });
  }
}

@Module({
  imports: [AuthModule, DatabaseModule],
  providers: [ScheduledJobRunner],
  exports: [ScheduledJobRunner],
})
export class ScheduledJobsModule {}
