-- migrate:up
ALTER TABLE notifications.outbox_events DROP CONSTRAINT outbox_events_event_key_check;
ALTER TABLE notifications.outbox_events ADD CONSTRAINT outbox_events_event_key_check CHECK (event_key IN (
  'TRACKER_ACCESS_GRANTED', 'TRACKER_ACCESS_REMOVED', 'TRACKER_ARCHIVED', 'TRACKER_RESTORED', 'CHAT_MESSAGE_CREATED'
));

-- migrate:down
ALTER TABLE notifications.outbox_events DROP CONSTRAINT outbox_events_event_key_check;
ALTER TABLE notifications.outbox_events ADD CONSTRAINT outbox_events_event_key_check CHECK (event_key IN (
  'TRACKER_ACCESS_GRANTED', 'TRACKER_ACCESS_REMOVED', 'CHAT_MESSAGE_CREATED'
)) NOT VALID;
