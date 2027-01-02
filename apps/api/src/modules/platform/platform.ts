import { BadRequestException, Body, Controller, Get, Injectable, Module, Param, Patch, Post, Put, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { TRACKER_ID } from '@dblue/constants';
import { Database, DatabaseModule } from '../../database/database';
import { parse } from '../../http';
import { AuthModule, AuthService } from '../auth/auth';
import { SecretsService } from './secrets';
import { SettingsService } from './settings';

const INVITE = z.strictObject({ email: z.email().max(254).transform(value => value.toLowerCase()) });
const UPDATE = z.strictObject({ value: z.unknown(), revision: z.number().int().positive() });
const UPDATE_SECRET = z.strictObject({ value: z.string().min(1).max(512), revision: z.number().int().min(0) });
const AUDIT_CURSOR = z.strictObject({ at: z.iso.datetime(), id: z.uuid() });

@Injectable()
class PlatformService {
  constructor(private readonly db: Database, private readonly settings: SettingsService) {}

  async workspace() {
    const config = await this.settings.read();
    return {
      enabledTools: config.TRACKER_ENABLED ? [TRACKER_ID] : [],
      chatPollMs: config.CHAT_POLL_MS ?? 5000,
      inboxPollMs: config.INBOX_POLL_MS ?? 30000,
      batchSize: config.LIST_BATCH_SIZE, concurrency: config.REQUEST_CONCURRENCY,
      workspaceStaleMs: config.WORKSPACE_STALE_MS, trackerStaleMs: config.TRACKER_STALE_MS, retentionMs: config.QUERY_RETENTION_MS,
    };
  }

  async accounts() {
    const { rows } = await this.db.query<{
      id: string;
      email: string;
      name: string;
      admin: boolean;
      enabled: boolean;
      linked: boolean;
      avatarUrl: string | null;
    }>(
      `SELECT id, email, display_name AS name, is_admin AS admin, enabled, (google_sub IS NOT NULL) AS linked, avatar_url AS "avatarUrl"
       FROM platform.accounts
       ORDER BY is_admin DESC, email ASC`,
    );
    return rows;
  }

  async invite(actor: string, email: string) {
    await this.db.transaction(async client => {
      const result = await client.query<{ id: string }>('INSERT INTO platform.accounts(email,display_name) VALUES($1,$1) ON CONFLICT(email) DO NOTHING RETURNING id', [email]);
      if (result.rows[0]) await client.query("INSERT INTO platform.audit(actor_id,action,target,details) VALUES($1,'account.admit',$2,'{}')", [actor, result.rows[0].id]);
    });
    return { admitted: true };
  }

  async audit(encoded?: string) {
    let cursor: z.infer<typeof AUDIT_CURSOR> | null = null;
    if (encoded) {
      try { cursor = AUDIT_CURSOR.parse(JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'))); }
      catch { throw new BadRequestException('The audit cursor is invalid.'); }
    }
    const settings = await this.settings.read();
    const limit = settings.LIST_BATCH_SIZE;
    const { rows } = await this.db.query<{ id: string; at: string }>(
      `SELECT e.id, to_char(e.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS at,
       a.display_name AS actor,e.action,e.target,e.details FROM platform.audit e JOIN platform.accounts a ON a.id=e.actor_id
       WHERE ($1::timestamptz IS NULL OR (e.created_at,e.id)<($1::timestamptz,$2::uuid))
       ORDER BY e.created_at DESC,e.id DESC LIMIT $3`, [cursor?.at ?? null, cursor?.id ?? null, limit + 1],
    );
    const tail = rows[limit - 1];
    return { items: rows.slice(0, limit), nextCursor: rows.length > limit ? Buffer.from(JSON.stringify({ at: tail.at, id: tail.id })).toString('base64url') : null };
  }
}

@Controller()
class PlatformController {
  constructor(
    private readonly auth: AuthService,
    private readonly settings: SettingsService,
    private readonly secrets: SecretsService,
    private readonly service: PlatformService,
  ) {}

  @Get('health')
  health() { return { status: 'ok', service: 'dblue-api', version: 1 }; }

  @Get('me/workspace')
  async workspace(@Req() req: Request) { await this.auth.require(req); return this.service.workspace(); }

  @Get('admin/settings')
  async getSettings(@Req() req: Request) { await this.auth.require(req, { admin: true }); return this.settings.list(); }

  @Patch('admin/settings/:key')
  async update(@Req() req: Request, @Param('key') key: string, @Body() input: unknown) {
    const actor = await this.auth.require(req, { admin: true, write: true });
    const body = parse(UPDATE, input);
    return this.settings.update(actor.id, key, body.value, body.revision, req.get('origin'));
  }

  @Get('admin/secrets')
  async getSecrets(@Req() req: Request) {
    await this.auth.require(req, { admin: true });
    return this.secrets.list();
  }

  @Put('admin/secrets/:key')
  async updateSecret(@Req() req: Request, @Param('key') key: string, @Body() input: unknown) {
    const actor = await this.auth.require(req, { admin: true, write: true });
    const body = parse(UPDATE_SECRET, input);
    return this.secrets.set(actor.id, key, body.value, body.revision);
  }

  @Get('admin/accounts')
  async accounts(@Req() req: Request) {
    await this.auth.require(req, { admin: true });
    return this.service.accounts();
  }

  @Post('admin/accounts')
  async invite(@Req() req: Request, @Body() input: unknown) {
    const actor = await this.auth.require(req, { admin: true, write: true });
    return this.service.invite(actor.id, parse(INVITE, input).email);
  }

  @Get('admin/audit')
  async audit(@Req() req: Request, @Query('cursor') cursor: unknown) {
    await this.auth.require(req, { admin: true });
    return this.service.audit(parse(z.string().max(450).optional(), cursor));
  }
}

@Module({ imports: [AuthModule, DatabaseModule], providers: [PlatformService], controllers: [PlatformController] })
export class PlatformModule {}
