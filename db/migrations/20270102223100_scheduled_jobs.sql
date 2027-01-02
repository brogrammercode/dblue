-- migrate:up
INSERT INTO platform.settings (key, value) VALUES
  ('SCHEDULED_JOBS_ENABLED', 'false'),
  ('SCHEDULED_JOBS_TIME', '"00:00"'),
  ('SCHEDULED_JOBS_TIME_ZONE', '"UTC"'),
  ('SCHEDULED_JOBS_CONCURRENCY', '2'),
  ('SCHEDULED_JOBS_BUDGET_MS', '30000');

CREATE TABLE platform.scheduled_job_runs (
  run_date date PRIMARY KEY,
  scheduled_at timestamptz NOT NULL,
  lease_id uuid NOT NULL DEFAULT gen_random_uuid(),
  lease_expires_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'succeeded', 'partial', 'interrupted')),
  outcomes jsonb NOT NULL DEFAULT '{}',
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  completed_at timestamptz
);

CREATE UNIQUE INDEX scheduled_job_runs_one_active
  ON platform.scheduled_job_runs (status)
  WHERE status = 'running';

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dblue_runtime') THEN
    GRANT SELECT, INSERT, UPDATE ON platform.scheduled_job_runs TO dblue_runtime;
  END IF;
END $$;

-- migrate:down
DROP TABLE platform.scheduled_job_runs;
DELETE FROM platform.settings WHERE key IN (
  'SCHEDULED_JOBS_ENABLED',
  'SCHEDULED_JOBS_TIME',
  'SCHEDULED_JOBS_TIME_ZONE',
  'SCHEDULED_JOBS_CONCURRENCY',
  'SCHEDULED_JOBS_BUDGET_MS'
);
