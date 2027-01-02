-- migrate:up
INSERT INTO platform.settings (key, value) VALUES
  ('CHAT_ENABLED', 'false'),
  ('CHAT_MAX_MESSAGE_LENGTH', '2000'),
  ('CHAT_SENDS_PER_MINUTE', '20');

CREATE SCHEMA chat;
CREATE TABLE chat.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tracker_id uuid NOT NULL,
  first_member uuid NOT NULL,
  second_member uuid NOT NULL,
  last_sequence integer NOT NULL DEFAULT 0,
  CHECK (first_member < second_member),
  UNIQUE (tracker_id, first_member, second_member),
  FOREIGN KEY (tracker_id, first_member) REFERENCES consistency.memberships(tracker_id, account_id),
  FOREIGN KEY (tracker_id, second_member) REFERENCES consistency.memberships(tracker_id, account_id)
);

CREATE TABLE chat.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES chat.conversations(id),
  sequence integer NOT NULL CHECK (sequence > 0),
  sender_id uuid NOT NULL REFERENCES platform.accounts(id),
  client_message_id uuid NOT NULL,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 10000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (conversation_id, sequence),
  UNIQUE (conversation_id, sender_id, client_message_id)
);

CREATE TABLE chat.read_cursors (
  conversation_id uuid NOT NULL REFERENCES chat.conversations(id),
  member_id uuid NOT NULL REFERENCES platform.accounts(id),
  sequence integer NOT NULL,
  PRIMARY KEY (conversation_id, member_id),
  FOREIGN KEY (conversation_id, sequence) REFERENCES chat.messages(conversation_id, sequence)
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dblue_runtime') THEN
    GRANT USAGE ON SCHEMA chat TO dblue_runtime;
    GRANT SELECT, INSERT, UPDATE ON chat.conversations, chat.read_cursors TO dblue_runtime;
    GRANT SELECT, INSERT ON chat.messages TO dblue_runtime;
  END IF;
END $$;

-- migrate:down
DROP TABLE chat.read_cursors;
DROP TABLE chat.messages;
DROP TABLE chat.conversations;
DROP SCHEMA chat;
DELETE FROM platform.settings WHERE key IN ('CHAT_ENABLED', 'CHAT_MAX_MESSAGE_LENGTH', 'CHAT_SENDS_PER_MINUTE');
