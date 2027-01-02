-- migrate:up
INSERT INTO platform.settings(key,value) VALUES
  ('NOTIFY_EMAIL_ENABLED','false'), ('NOTIFY_PUSH_ENABLED','false'),
  ('NOTIFY_BATCH_SIZE','5'), ('NOTIFY_EVENT_TTL_HOURS','48'), ('NOTIFY_RETRY_LIMIT','3'),
  ('NOTIFY_WEB_ORIGIN','""'), ('NOTIFY_GMAIL_ADDRESS','""'),
  ('NOTIFY_FIREBASE_CONFIG','""'), ('NOTIFY_FIREBASE_VAPID','""');

CREATE TABLE notifications.preferences (
  account_id uuid PRIMARY KEY REFERENCES platform.accounts(id),
  email boolean NOT NULL DEFAULT false,
  push boolean NOT NULL DEFAULT false
);
CREATE TABLE notifications.push_devices (
  installation_id uuid PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES platform.accounts(id),
  token text NOT NULL UNIQUE,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX push_devices_account_idx ON notifications.push_devices(account_id);
CREATE TABLE notifications.deliveries (
  event_id uuid NOT NULL REFERENCES notifications.outbox_events(id),
  channel text NOT NULL CHECK (channel IN ('email','push')),
  destination_id uuid NOT NULL,
  status text NOT NULL CHECK (status IN ('sending','accepted','retry','rejected','ambiguous')),
  attempts integer NOT NULL CHECK (attempts BETWEEN 1 AND 5),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (event_id,channel,destination_id)
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dblue_runtime') THEN
    GRANT SELECT, INSERT, UPDATE ON notifications.preferences, notifications.deliveries TO dblue_runtime;
    GRANT SELECT, INSERT, UPDATE, DELETE ON notifications.push_devices TO dblue_runtime;
  END IF;
END $$;

-- migrate:down
DROP TABLE notifications.deliveries, notifications.push_devices, notifications.preferences;
DELETE FROM platform.settings WHERE key IN (
  'NOTIFY_EMAIL_ENABLED','NOTIFY_PUSH_ENABLED','NOTIFY_BATCH_SIZE','NOTIFY_EVENT_TTL_HOURS','NOTIFY_RETRY_LIMIT',
  'NOTIFY_WEB_ORIGIN','NOTIFY_GMAIL_ADDRESS','NOTIFY_FIREBASE_CONFIG','NOTIFY_FIREBASE_VAPID'
);
