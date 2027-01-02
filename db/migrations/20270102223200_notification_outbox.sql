-- migrate:up
CREATE SCHEMA notifications;

CREATE TABLE notifications.outbox_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key text NOT NULL CHECK (event_key IN (
    'TRACKER_ACCESS_GRANTED', 'TRACKER_ACCESS_REMOVED', 'CHAT_MESSAGE_CREATED'
  )),
  source_id uuid NOT NULL,
  tracker_id uuid NOT NULL REFERENCES consistency.trackers(id),
  recipient_id uuid NOT NULL REFERENCES platform.accounts(id),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (event_key, source_id, recipient_id)
);

CREATE INDEX outbox_events_created_idx ON notifications.outbox_events (created_at, id);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dblue_runtime') THEN
    GRANT USAGE ON SCHEMA notifications TO dblue_runtime;
    GRANT SELECT, INSERT ON notifications.outbox_events TO dblue_runtime;
  END IF;
END $$;

-- migrate:down
DROP TABLE notifications.outbox_events;
DROP SCHEMA notifications;
