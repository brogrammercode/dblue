-- migrate:up
CREATE TABLE platform.oauth_attempts (
  state_digest text PRIMARY KEY,
  browser_digest text NOT NULL,
  nonce_digest text NOT NULL,
  code_verifier text NOT NULL,
  mode text NOT NULL CHECK (mode IN ('login', 'setup')),
  app_origin text NOT NULL,
  redirect_uri text NOT NULL,
  client_id text NOT NULL,
  setup_origins jsonb,
  setup_token_digest text,
  expires_at timestamptz NOT NULL,
  CHECK (
    (mode = 'login' AND setup_origins IS NULL AND setup_token_digest IS NULL)
    OR (mode = 'setup' AND setup_origins IS NOT NULL AND setup_token_digest IS NOT NULL)
  )
);
CREATE INDEX oauth_attempts_expires_idx ON platform.oauth_attempts (expires_at);
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dblue_runtime') THEN
    GRANT SELECT, INSERT, DELETE ON platform.oauth_attempts TO dblue_runtime;
  END IF;
END $$;

-- migrate:down
DROP TABLE platform.oauth_attempts;
