import type { PoolClient } from 'pg';

export const NOTIFICATION_EVENT = {
  TRACKER_ACCESS_GRANTED: 'TRACKER_ACCESS_GRANTED',
  TRACKER_ACCESS_REMOVED: 'TRACKER_ACCESS_REMOVED',
  TRACKER_ARCHIVED: 'TRACKER_ARCHIVED',
  TRACKER_RESTORED: 'TRACKER_RESTORED',
  CHAT_MESSAGE_CREATED: 'CHAT_MESSAGE_CREATED',
} as const;

export async function enqueueNotification(client: PoolClient, event: {
  type: typeof NOTIFICATION_EVENT[keyof typeof NOTIFICATION_EVENT];
  sourceId: string;
  trackerId: string;
  recipientId: string;
}) {
  await client.query(
    `INSERT INTO notifications.outbox_events(event_key,source_id,tracker_id,recipient_id)
     VALUES ($1,$2,$3,$4) ON CONFLICT(event_key,source_id,recipient_id) DO NOTHING`,
    [event.type, event.sourceId, event.trackerId, event.recipientId],
  );
}
