-- migrate:up
CREATE TABLE platform.secrets (
  key text PRIMARY KEY,
  value text NOT NULL,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE platform.oauth_attempts
  ADD COLUMN setup_client_secret text;
ALTER TABLE platform.oauth_attempts
  DROP CONSTRAINT IF EXISTS oauth_attempts_check;
ALTER TABLE platform.oauth_attempts
  ADD CONSTRAINT oauth_attempts_setup_check CHECK (
    (mode = 'login' AND setup_origins IS NULL AND setup_token_digest IS NULL AND setup_client_secret IS NULL)
    OR (mode = 'setup' AND setup_origins IS NOT NULL AND setup_token_digest IS NOT NULL AND setup_client_secret IS NOT NULL)
  );
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dblue_runtime') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON platform.secrets TO dblue_runtime;
  END IF;
END $$;

-- migrate:down
ALTER TABLE platform.oauth_attempts
  DROP CONSTRAINT IF EXISTS oauth_attempts_setup_check;
ALTER TABLE platform.oauth_attempts
  DROP COLUMN IF EXISTS setup_client_secret;
ALTER TABLE platform.oauth_attempts
  ADD CONSTRAINT oauth_attempts_check CHECK (
    (mode = 'login' AND setup_origins IS NULL AND setup_token_digest IS NULL)
    OR (mode = 'setup' AND setup_origins IS NOT NULL AND setup_token_digest IS NOT NULL)
  );
DROP TABLE platform.secrets;
