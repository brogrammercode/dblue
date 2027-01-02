import { BadRequestException, Body, ConflictException, Controller, Get, HttpException, Injectable, Module, NotFoundException, Param, Post, Put, Query, Req } from '@nestjs/common';
import { SETTING_KEYS as K } from '@dblue/constants';
import type { Request } from 'express';
import { DatabaseError, type PoolClient } from 'pg';
import { z } from 'zod';
import { Database, DatabaseModule } from '../../database/database';
import { parse } from '../../http';
import { AuthModule, AuthService } from '../auth/auth';
import { enqueueNotification, NOTIFICATION_EVENT } from '../notifications/outbox';
import { CHAT_MESSAGE_LIMIT, SettingsService } from '../platform/settings';

const ID = z.uuid().transform(value => value.toLowerCase());
const SEQUENCE = z.number().int().min(1).max(2_147_483_647);
const PAGE_SIZE = 25;
const MEMBERSHIP_LOCK_WAIT = '350ms';
const CREATE = z.strictObject({ trackerId: ID, memberId: ID });
const SEND = z.strictObject({ clientMessageId: ID, body: z.string().trim().min(1).max(CHAT_MESSAGE_LIMIT).refine(value => !value.includes('\0')) });
const CURSOR = z.string().max(256).regex(/^[A-Za-z0-9_-]+$/);
const CURSOR_VALUE = z.strictObject({ actor: ID, conversation: ID, sequence: SEQUENCE });
const HISTORY = z.strictObject({ before: CURSOR.optional(), after: CURSOR.optional() })
  .refine(value => value.before === undefined || value.after === undefined);
const READ = z.strictObject({ sequence: SEQUENCE });

type Conversation = {
  id: string;
  trackerId: string;
  firstMember: string;
  secondMember: string;
};
type Message = { id: string; sequence: number; senderId: string; clientMessageId: string; body: string; createdAt: Date };
const CONVERSATION_COLUMNS = 'id,tracker_id AS "trackerId",first_member AS "firstMember",second_member AS "secondMember"';
const MESSAGE_COLUMNS = 'id,sequence,sender_id AS "senderId",client_message_id AS "clientMessageId",body,created_at AS "createdAt"';

function historyPosition(cursor: string | undefined, actor: string, conversation: string) {
  if (!cursor) return null;
  let value: unknown;
  try { value = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')); } catch {
    throw new BadRequestException('Invalid conversation cursor.');
  }
  const parsed = CURSOR_VALUE.safeParse(value);
  if (!parsed.success || parsed.data.actor !== actor || parsed.data.conversation !== conversation) {
    throw new BadRequestException('Invalid conversation cursor.');
  }
  return parsed.data.sequence;
}

function historyCursor(actor: string, conversation: string, sequence: number) {
  return Buffer.from(JSON.stringify({ actor, conversation, sequence })).toString('base64url');
}

@Injectable()
export class ChatService {
  constructor(private readonly db: Database, private readonly settings: SettingsService) {}

  private async assertMembers(client: PoolClient, trackerId: string, members: string[], write: boolean) {
    await client.query("SELECT set_config('lock_timeout', $1, true)", [MEMBERSHIP_LOCK_WAIT]);
    const { rows } = await client.query<{ archived: boolean }>(
      `SELECT t.archived
       FROM consistency.memberships m
       JOIN consistency.trackers t ON t.id=m.tracker_id
       JOIN platform.accounts a ON a.id=m.account_id
       WHERE m.tracker_id=$1 AND m.account_id=ANY($2::uuid[]) AND m.active AND a.enabled
       ORDER BY m.account_id FOR SHARE OF m,t,a`,
      [trackerId, members],
    ).catch((error: unknown) => {
      if (error instanceof DatabaseError && error.code === '55P03') {
        throw new ConflictException('Tracker access is changing. Retry in a moment.');
      }
      throw error;
    });
    if (rows.length !== 2) throw new NotFoundException('Conversation not found.');
    if (write && rows[0].archived) throw new ConflictException('Archived trackers are read-only.');
  }

  private async requireConversation(client: PoolClient, actor: string, id: string, write = false) {
    const { rows } = await client.query<Conversation>(
      `SELECT ${CONVERSATION_COLUMNS} FROM chat.conversations
       WHERE id=$1 AND $2 IN (first_member,second_member) ${write ? 'FOR NO KEY UPDATE' : ''}`,
      [id, actor],
    );
    const conversation = rows[0];
    if (!conversation) throw new NotFoundException('Conversation not found.');
    await this.assertMembers(client, conversation.trackerId, [conversation.firstMember, conversation.secondMember], write);
    return conversation;
  }

  async create(actor: string, input: z.infer<typeof CREATE>) {
    if (input.memberId === actor) throw new BadRequestException('Select another tracker member.');
    const [first, second] = [actor, input.memberId].sort();
    return this.db.transaction(async client => {
      await this.assertMembers(client, input.trackerId, [first, second], true);
      await client.query(
        `INSERT INTO chat.conversations(tracker_id,first_member,second_member)
         VALUES($1,$2,$3) ON CONFLICT DO NOTHING`, [input.trackerId, first, second],
      );
      const { rows } = await client.query<Conversation>(
        `SELECT ${CONVERSATION_COLUMNS} FROM chat.conversations WHERE tracker_id=$1 AND first_member=$2 AND second_member=$3`,
        [input.trackerId, first, second],
      );
      return rows[0];
    });
  }

  async contacts(actor: string, trackerId: string, after?: string) {
    const { rows } = await this.db.query<{ id: string; name: string; avatarUrl: string | null }>(
      `SELECT a.id,a.display_name AS name,a.avatar_url AS "avatarUrl"
       FROM consistency.memberships m JOIN platform.accounts a ON a.id=m.account_id
       WHERE m.tracker_id=$1 AND m.active AND a.enabled AND a.id<>$2
         AND ($3::uuid IS NULL OR a.id>$3)
         AND EXISTS (
           SELECT 1 FROM consistency.memberships self JOIN consistency.trackers t ON t.id=self.tracker_id
           WHERE self.tracker_id=$1 AND self.account_id=$2 AND self.active AND NOT t.archived
         )
       ORDER BY a.id LIMIT $4`, [trackerId, actor, after ?? null, PAGE_SIZE + 1],
    );
    const items = rows.slice(0, PAGE_SIZE);
    return { items, nextCursor: rows.length > PAGE_SIZE ? items.at(-1)!.id : null };
  }

  async detail(actor: string, id: string) {
    return this.db.transaction(async client => {
      const current = await this.requireConversation(client, actor, id);
      const peer = actor === current.firstMember ? current.secondMember : current.firstMember;
      const { rows } = await client.query<{ id: string; name: string; avatarUrl: string | null; archived: boolean }>(
        `SELECT a.id,a.display_name AS name,a.avatar_url AS "avatarUrl",t.archived
         FROM platform.accounts a JOIN consistency.trackers t ON t.id=$2 WHERE a.id=$1`, [peer, current.trackerId],
      );
      return { ...current, peer: rows[0] };
    });
  }

  async send(actor: string, id: string, input: z.infer<typeof SEND>) {
    const settings = await this.settings.read(true);
    return this.db.transaction(async client => {
      const conversation = await this.requireConversation(client, actor, id, true);
      const previous = await client.query<Message>(
        `SELECT ${MESSAGE_COLUMNS} FROM chat.messages WHERE conversation_id=$1 AND sender_id=$2 AND client_message_id=$3`,
        [id, actor, input.clientMessageId],
      );
      if (previous.rows[0]) {
        if (previous.rows[0].body !== input.body) throw new ConflictException('This message ID was already used.');
        return previous.rows[0];
      }
      if (input.body.length > settings[K.CHAT_MAX_MESSAGE_LENGTH]) throw new BadRequestException('This message is too long.');
      const counter = await client.query<{ hits: number }>(
        `INSERT INTO platform.rate_limits(scope,bucket,hits) VALUES($1,date_trunc('minute',now()),1)
         ON CONFLICT(scope,bucket) DO UPDATE SET hits=platform.rate_limits.hits+1 RETURNING hits`,
        ['chat:' + actor],
      );
      if (counter.rows[0].hits > settings[K.CHAT_SENDS_PER_MINUTE]) throw new HttpException('Message limit reached.', 429);
      const message = await client.query<Message>(
        `WITH position AS (
           UPDATE chat.conversations SET last_sequence=last_sequence+1 WHERE id=$1 RETURNING last_sequence
         ) INSERT INTO chat.messages(conversation_id,sequence,sender_id,client_message_id,body)
           SELECT $1,last_sequence,$2,$3,$4 FROM position RETURNING ${MESSAGE_COLUMNS}`,
        [id, actor, input.clientMessageId, input.body],
      );
      await enqueueNotification(client, {
        type: NOTIFICATION_EVENT.CHAT_MESSAGE_CREATED,
        sourceId: message.rows[0].id,
        trackerId: conversation.trackerId,
        recipientId: actor === conversation.firstMember ? conversation.secondMember : conversation.firstMember,
      });
      return message.rows[0];
    });
  }

  async history(actor: string, id: string, query: z.infer<typeof HISTORY>) {
    return this.db.transaction(async client => {
      await this.requireConversation(client, actor, id);
      const before = historyPosition(query.before, actor, id);
      const after = historyPosition(query.after, actor, id);
      const incremental = after !== null;
      const { rows } = await client.query<Message>(
        `SELECT ${MESSAGE_COLUMNS} FROM chat.messages WHERE conversation_id=$1
         AND ($2::int IS NULL OR sequence<$2) AND ($3::int IS NULL OR sequence>$3)
         ORDER BY sequence ${incremental ? 'ASC' : 'DESC'} LIMIT $4`,
        [id, before, after, PAGE_SIZE + 1],
      );
      const page = rows.slice(0, PAGE_SIZE);
      const more = rows.length > PAGE_SIZE;
      if (!incremental) page.reverse();
      const latest = page.at(-1)?.sequence ?? after;
      return {
        items: page,
        nextBefore: !incremental && more ? historyCursor(actor, id, page[0].sequence) : null,
        nextAfter: latest === null ? null : historyCursor(actor, id, latest),
        hasMoreAfter: incremental && more,
      };
    });
  }

  async markRead(actor: string, id: string, sequence: number) {
    return this.db.transaction(async client => {
      await this.requireConversation(client, actor, id);
      const { rows } = await client.query<{ sequence: number }>(
        `INSERT INTO chat.read_cursors(conversation_id,member_id,sequence)
         SELECT $1,$2,sequence FROM chat.messages WHERE conversation_id=$1 AND sequence=$3
         ON CONFLICT (conversation_id,member_id) DO UPDATE
           SET sequence=GREATEST(chat.read_cursors.sequence,EXCLUDED.sequence) RETURNING sequence`,
        [id, actor, sequence],
      );
      if (!rows[0]) throw new NotFoundException('Message not found.');
      return rows[0];
    });
  }
}

@Controller('chat')
class ChatController {
  constructor(private readonly auth: AuthService, private readonly settings: SettingsService, private readonly chat: ChatService) {}

  private async access(request: Request, write = false) {
    const account = await this.auth.require(request, { write });
    const settings = await this.settings.read();
    if (!settings[K.CHAT_ENABLED] || !settings[K.TRACKER_ENABLED]) throw new NotFoundException('Chat is unavailable.');
    return account.id;
  }

  @Get('contacts')
  async contacts(@Req() request: Request, @Query() query: unknown) {
    const account = await this.access(request);
    const input = parse(z.strictObject({ trackerId: ID, after: ID.optional() }), query);
    return this.chat.contacts(account, input.trackerId, input.after);
  }

  @Post('conversations')
  async create(@Req() request: Request, @Body() body: unknown) {
    return this.chat.create(await this.access(request, true), parse(CREATE, body));
  }

  @Get('conversations/:id')
  async detail(@Req() request: Request, @Param('id') id: string) {
    return this.chat.detail(await this.access(request), parse(ID, id));
  }

  @Get('conversations/:id/messages')
  async history(@Req() request: Request, @Param('id') id: string, @Query() query: unknown) {
    return this.chat.history(await this.access(request), parse(ID, id), parse(HISTORY, query));
  }

  @Post('conversations/:id/messages')
  async send(@Req() request: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.chat.send(await this.access(request, true), parse(ID, id), parse(SEND, body));
  }

  @Put('conversations/:id/read')
  async markRead(@Req() request: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.chat.markRead(await this.access(request, true), parse(ID, id), parse(READ, body).sequence);
  }
}

@Module({ imports: [AuthModule, DatabaseModule], providers: [ChatService], controllers: [ChatController] })
export class ChatModule {}
