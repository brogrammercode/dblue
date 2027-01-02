-- migrate:up
CREATE TABLE consistency.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tracker_id uuid NOT NULL,
  member_id uuid NOT NULL,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  repeatable boolean NOT NULL DEFAULT false,
  assigned_date date NOT NULL,
  repeat_started_on date,
  repeat_ended_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT repeatable OR repeat_started_on IS NOT NULL),
  FOREIGN KEY (tracker_id, member_id) REFERENCES consistency.memberships (tracker_id, account_id)
);
CREATE INDEX tasks_member_idx ON consistency.tasks (tracker_id, member_id, repeatable DESC, assigned_date DESC, created_at ASC);

CREATE TABLE consistency.task_logs (
  task_id uuid NOT NULL REFERENCES consistency.tasks ON DELETE CASCADE,
  local_date date NOT NULL,
  status text NOT NULL CHECK (status IN ('done', 'skipped')),
  completed_at timestamptz,
  PRIMARY KEY (task_id, local_date)
);
CREATE INDEX task_logs_date_idx ON consistency.task_logs (local_date, task_id);

CREATE TABLE consistency.day_settings (
  tracker_id uuid NOT NULL,
  member_id uuid NOT NULL,
  local_date date NOT NULL,
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'members')),
  PRIMARY KEY (tracker_id, member_id, local_date),
  FOREIGN KEY (tracker_id, member_id) REFERENCES consistency.memberships (tracker_id, account_id)
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dblue_runtime') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON consistency.tasks, consistency.task_logs, consistency.day_settings TO dblue_runtime;
  END IF;
END $$;

-- migrate:down
DROP TABLE IF EXISTS consistency.day_settings;
DROP TABLE IF EXISTS consistency.task_logs;
DROP TABLE IF EXISTS consistency.tasks;
