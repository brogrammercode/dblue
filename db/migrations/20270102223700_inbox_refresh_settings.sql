-- migrate:up
INSERT INTO platform.settings(key,value) VALUES ('CHAT_POLL_MS','5000'), ('INBOX_POLL_MS','30000');

-- migrate:down
DELETE FROM platform.settings WHERE key IN ('CHAT_POLL_MS', 'INBOX_POLL_MS');
