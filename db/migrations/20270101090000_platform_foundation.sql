-- migrate:up
CREATE SCHEMA platform;
CREATE SCHEMA consistency;
CREATE TABLE platform.accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  google_sub text UNIQUE,
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  display_name text NOT NULL,
  is_admin boolean NOT NULL DEFAULT false,
  enabled boolean NOT NULL DEFAULT true
);
CREATE TABLE platform.sessions (
  digest text PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES platform.accounts ON DELETE CASCADE,
  csrf_digest text NOT NULL,
  expires_at timestamptz NOT NULL,
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_account_idx ON platform.sessions (account_id);
CREATE TABLE platform.settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0)
);
INSERT INTO platform.settings (key, value) VALUES
 ('GOOGLE_CLIENT_ID', 'null'), ('APPROVED_ORIGINS', '[]'),
 ('TRACKER_ENABLED', 'true'), ('LIST_BATCH_SIZE', '25'), ('MAX_LIST_BATCH_SIZE', '100'),
 ('REQUEST_CONCURRENCY', '3'), ('WORKSPACE_STALE_MS', '120000'),
 ('TRACKER_STALE_MS', '30000'), ('QUERY_RETENTION_MS', '600000'),
 ('JSON_PAYLOAD_BYTES', '65536'), ('AUTH_RATE_LIMIT', '20'),
 ('SESSION_IDLE_MINUTES', '120'), ('SESSION_MAX_HOURS', '24');
CREATE TABLE platform.setup (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  completed boolean NOT NULL DEFAULT false
);
INSERT INTO platform.setup DEFAULT VALUES;
CREATE TABLE platform.rate_limits (
  scope text NOT NULL,
  bucket timestamptz NOT NULL,
  hits integer NOT NULL,
  PRIMARY KEY (scope, bucket)
);
CREATE TABLE platform.audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES platform.accounts,
  action text NOT NULL,
  target text NOT NULL,
  details jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_sort_idx ON platform.audit (created_at DESC, id DESC);
CREATE TABLE consistency.trackers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES platform.accounts,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  time_zone text NOT NULL,
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX trackers_sort_idx ON consistency.trackers (created_at DESC, id DESC);
CREATE TABLE consistency.memberships (
  tracker_id uuid NOT NULL REFERENCES consistency.trackers,
  account_id uuid NOT NULL REFERENCES platform.accounts,
  active boolean NOT NULL DEFAULT true,
  PRIMARY KEY (tracker_id, account_id)
);
CREATE INDEX memberships_account_idx ON consistency.memberships (account_id, tracker_id) WHERE active;
CREATE TABLE consistency.check_ins (
  tracker_id uuid NOT NULL,
  member_id uuid NOT NULL,
  local_date date NOT NULL,
  PRIMARY KEY (tracker_id, member_id, local_date),
  FOREIGN KEY (tracker_id, member_id) REFERENCES consistency.memberships (tracker_id, account_id)
);
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dblue_runtime') THEN
    GRANT USAGE ON SCHEMA platform, consistency TO dblue_runtime;
    GRANT SELECT, INSERT, UPDATE ON platform.accounts, platform.settings, platform.setup TO dblue_runtime;
    GRANT SELECT, INSERT, UPDATE, DELETE ON platform.sessions, platform.rate_limits TO dblue_runtime;
    GRANT SELECT, INSERT ON platform.audit TO dblue_runtime;
    GRANT SELECT, INSERT, UPDATE ON consistency.trackers, consistency.memberships TO dblue_runtime;
    GRANT SELECT, INSERT, DELETE ON consistency.check_ins TO dblue_runtime;
  END IF;
END $$;

-- migrate:down
DROP SCHEMA consistency CASCADE;
DROP SCHEMA platform CASCADE;
