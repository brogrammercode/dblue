import { BadRequestException, Body, Controller, Get, Injectable, Module, NotFoundException, Param, Patch, Query, Req } from '@nestjs/common';
import { SETTING_KEYS as K } from '@dblue/constants';
import type { Request } from 'express';
import { z } from 'zod';
import { Database, DatabaseModule } from '../../database/database';
import { parse } from '../../http';
import { AuthModule, AuthService } from '../auth/auth';
import { SettingsService } from '../platform/settings';

const ID = z.uuid();
const TYPES = z.enum(['CHAT', 'CONSISTENCY', 'PLATFORM']);
const FILTER = z.strictObject({ type: TYPES.optional(), cursor: z.string().max(400).regex(/^[\w-]+$/).optional() });
const ACTION = z.strictObject({ action: z.enum(['read', 'dismiss']) });
const CURSOR = z.strictObject({ account: ID, type: TYPES.nullable(), id: ID, time: z.string().max(40), unread: z.boolean() });
const PAGE_SIZE = 25;
const DOCK_TYPE_LIMIT = 3;
const DOCK_ROW_LIMIT = 2;

type InboxType = z.infer<typeof TYPES>;
type InboxRow = {
  id: string; type: InboxType; title: string; subtitle: string; time: string; unread: boolean;
  unreadCount: number; trackerId: string | null; avatarUrl: string | null;
};
const VISIBLE_ROWS = `
  WITH tracker_items AS (
    SELECT e.id,'CONSISTENCY'::text AS type,
      CASE e.event_key WHEN 'TRACKER_ACCESS_GRANTED' THEN 'Tracker access granted'
        WHEN 'TRACKER_ARCHIVED' THEN 'Tracker archived' WHEN 'TRACKER_RESTORED' THEN 'Tracker restored'
        ELSE 'Tracker access removed' END AS title,
      CASE WHEN m.active THEN t.name ELSE 'Your tracker access changed' END AS subtitle,
      e.created_at AS time,s.read_at IS NULL AS unread,(s.read_at IS NULL)::int AS "unreadCount",
      CASE WHEN m.active THEN t.id END AS "trackerId",NULL::text AS "avatarUrl"
    FROM notifications.outbox_events e
    JOIN consistency.trackers t ON t.id=e.tracker_id
    LEFT JOIN consistency.memberships m ON m.tracker_id=t.id AND m.account_id=$1
    LEFT JOIN notifications.inbox_state s ON s.account_id=$1 AND s.event_id=e.id
    WHERE $2 AND e.recipient_id=$1 AND s.dismissed_at IS NULL
      AND (
        e.event_key=CASE WHEN m.active THEN 'TRACKER_ACCESS_GRANTED' ELSE 'TRACKER_ACCESS_REMOVED' END
        OR (m.active AND e.event_key=CASE WHEN t.archived THEN 'TRACKER_ARCHIVED' ELSE 'TRACKER_RESTORED' END)
      )
      AND NOT EXISTS (
        SELECT 1 FROM notifications.outbox_events n
        WHERE n.recipient_id=$1 AND n.tracker_id=e.tracker_id
          AND CASE WHEN e.event_key IN ('TRACKER_ACCESS_GRANTED','TRACKER_ACCESS_REMOVED')
            THEN n.event_key IN ('TRACKER_ACCESS_GRANTED','TRACKER_ACCESS_REMOVED')
            ELSE n.event_key IN ('TRACKER_ARCHIVED','TRACKER_RESTORED') END
          AND (n.created_at,n.id)>(e.created_at,e.id)
      )
  ), chat_items AS (
    SELECT c.id,'CHAT'::text AS type,a.display_name AS title,t.name AS subtitle,
      latest.created_at AS time,counts.total>0 AS unread,counts.total AS "unreadCount",
      t.id AS "trackerId",a.avatar_url AS "avatarUrl"
    FROM chat.conversations c
    JOIN consistency.trackers t ON t.id=c.tracker_id
    JOIN consistency.memberships self ON self.tracker_id=t.id AND self.account_id=$1 AND self.active
    JOIN consistency.memberships peer ON peer.tracker_id=t.id AND peer.active
      AND peer.account_id=CASE WHEN c.first_member=$1 THEN c.second_member ELSE c.first_member END
    JOIN platform.accounts a ON a.id=peer.account_id AND a.enabled
    JOIN LATERAL (
      SELECT created_at FROM chat.messages WHERE conversation_id=c.id ORDER BY sequence DESC LIMIT 1
    ) latest ON true
    LEFT JOIN chat.read_cursors r ON r.conversation_id=c.id AND r.member_id=$1
    JOIN LATERAL (
      SELECT count(*)::int AS total FROM chat.messages
      WHERE conversation_id=c.id AND sequence>COALESCE(r.sequence,0) AND sender_id<>$1
    ) counts ON true
    WHERE $2 AND $3 AND $1 IN (c.first_member,c.second_member)
  ), visible AS (SELECT * FROM tracker_items UNION ALL SELECT * FROM chat_items)`;

@Injectable()
class InboxService {
  constructor(private readonly db: Database, private readonly settings: SettingsService) {}

  private async scope(account: string) {
    const policy = await this.settings.read();
    return [account, policy[K.TRACKER_ENABLED], policy[K.CHAT_ENABLED]] as const;
  }

  async summary(account: string) {
    const scope = await this.scope(account);
    const { rows } = await this.db.query<{ type: InboxType; count: number; unread: number; items: InboxRow[] }>(
      VISIBLE_ROWS + `, ranked AS (
        SELECT *,row_number() OVER (PARTITION BY type ORDER BY unread DESC,time DESC,id DESC) AS position FROM visible
      )
      SELECT type,count(*)::int AS count,(count(*) FILTER (WHERE unread))::int AS unread,
        jsonb_agg(to_jsonb(ranked)-'position' ORDER BY position) FILTER (WHERE position<=$4) AS items
      FROM ranked GROUP BY type ORDER BY type`, [...scope, DOCK_ROW_LIMIT],
    );
    return {
      unread: rows.reduce((total, group) => total + group.unread, 0),
      hasMoreTypes: rows.length > DOCK_TYPE_LIMIT,
      types: rows.slice(0, DOCK_TYPE_LIMIT).map(group => ({ ...group, hasMore: group.count > DOCK_ROW_LIMIT })),
      chatEnabled: Boolean(scope[1] && scope[2]),
    };
  }

  async list(account: string, filter: z.infer<typeof FILTER>) {
    const scope = await this.scope(account);
    let cursor: z.infer<typeof CURSOR> | null = null;
    if (filter.cursor) {
      try { cursor = CURSOR.parse(JSON.parse(Buffer.from(filter.cursor, 'base64url').toString('utf8'))); } catch {
        throw new BadRequestException('Invalid Inbox cursor.');
      }
      if (cursor.account !== account || cursor.type !== (filter.type ?? null) || !Number.isFinite(Date.parse(cursor.time))) {
        throw new BadRequestException('Invalid Inbox cursor.');
      }
    }
    const { rows } = await this.db.query<InboxRow>(
      VISIBLE_ROWS + ` SELECT id,type,title,subtitle,time::text,unread,"unreadCount","trackerId","avatarUrl" FROM visible
       WHERE ($4::text IS NULL OR type=$4) AND ($5::uuid IS NULL OR (unread,time,id)<($6::boolean,$7::timestamptz,$5::uuid))
       ORDER BY unread DESC,time DESC,id DESC LIMIT $8`,
      [...scope, filter.type ?? null, cursor?.id ?? null, cursor?.unread ?? null, cursor?.time ?? null, PAGE_SIZE + 1],
    );
    const items = rows.slice(0, PAGE_SIZE);
    const last = items.at(-1);
    const nextCursor = rows.length > PAGE_SIZE && last ? Buffer.from(JSON.stringify({
      account, type: filter.type ?? null, id: last.id, time: last.time, unread: last.unread,
    })).toString('base64url') : null;
    return { items, nextCursor };
  }

  async update(account: string, id: string, action: z.infer<typeof ACTION>['action']) {
    const scope = await this.scope(account);
    const result = await this.db.query(
      VISIBLE_ROWS + ` INSERT INTO notifications.inbox_state(account_id,event_id,read_at,dismissed_at)
        SELECT $1,id,now(),CASE WHEN $5='dismiss' THEN now() END FROM tracker_items WHERE id=$4
        ON CONFLICT(account_id,event_id) DO UPDATE
          SET read_at=COALESCE(notifications.inbox_state.read_at,EXCLUDED.read_at),
              dismissed_at=COALESCE(notifications.inbox_state.dismissed_at,EXCLUDED.dismissed_at)`,
      [...scope, id, action],
    );
    if (!result.rowCount) throw new NotFoundException('Inbox item not found.');
    return { updated: true };
  }
}

@Controller('inbox')
class InboxController {
  constructor(private readonly auth: AuthService, private readonly inbox: InboxService) {}

  @Get('summary')
  async summary(@Req() request: Request) {
    return this.inbox.summary((await this.auth.require(request)).id);
  }

  @Get('items')
  async list(@Req() request: Request, @Query() query: unknown) {
    return this.inbox.list((await this.auth.require(request)).id, parse(FILTER, query));
  }

  @Patch('items/:id')
  async update(@Req() request: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.inbox.update((await this.auth.require(request, { write: true })).id, parse(ID, id), parse(ACTION, body).action);
  }
}

@Module({ imports: [AuthModule, DatabaseModule], providers: [InboxService], controllers: [InboxController] })
export class InboxModule {}
