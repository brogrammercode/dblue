-- migrate:up
CREATE TABLE notifications.inbox_state (
  event_id uuid NOT NULL REFERENCES notifications.outbox_events(id),
  account_id uuid NOT NULL REFERENCES platform.accounts(id),
  read_at timestamptz,
  dismissed_at timestamptz,
  PRIMARY KEY (account_id, event_id)
);
CREATE INDEX outbox_events_recipient_idx ON notifications.outbox_events (recipient_id, created_at DESC, id DESC);
CREATE INDEX chat_conversations_first_member_idx ON chat.conversations (first_member);
CREATE INDEX chat_conversations_second_member_idx ON chat.conversations (second_member);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dblue_runtime') THEN
    GRANT SELECT, INSERT, UPDATE ON notifications.inbox_state TO dblue_runtime;
  END IF;
END $$;

-- migrate:down
DROP INDEX chat.chat_conversations_second_member_idx;
DROP INDEX chat.chat_conversations_first_member_idx;
DROP INDEX notifications.outbox_events_recipient_idx;
DROP TABLE notifications.inbox_state;
