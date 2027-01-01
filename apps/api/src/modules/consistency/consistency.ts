import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, Injectable, Module, NotFoundException, Param, Patch, Post, Put, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { MAX_TRACKER_NAME_LENGTH } from '@dblue/constants';
import { Database, DatabaseModule } from '../../database/database';
import { parse } from '../../http';
import { AuthModule, AuthService } from '../auth/auth';
import { SettingsService } from '../platform/settings';
import { DAY, summarize, trackerToday, yearWindow } from './calendar';

const ID = z.uuid();
const NAME = z.string().trim().min(1).max(MAX_TRACKER_NAME_LENGTH);
const TIME_ZONE = z.string().min(1).max(90).refine(value => {
  try { new Intl.DateTimeFormat('en', { timeZone: value }); return true; } catch { return false; }
}, 'Select a valid time zone.');
const NEW_TRACKER = z.strictObject({ name: NAME, timeZone: TIME_ZONE });
const TRACKER_EDIT = z.strictObject({ name: NAME.optional(), archived: z.boolean().optional() })
  .refine(value => value.name !== undefined || value.archived !== undefined);
const ADD_MEMBER = z.strictObject({ email: z.email().max(254).transform(email => email.toLowerCase()) });
const CHECK_IN = z.strictObject({ complete: z.boolean() });
const LIST_QUERY = z.strictObject({
  fields: z.string().max(150).optional(), limit: z.coerce.number().int().min(1).max(100).optional(),
  cursor: z.string().max(450).optional(), archived: z.enum(['true', 'false']).optional(),
});
const CURSOR = z.strictObject({ id: ID, created: z.iso.datetime(), archived: z.boolean(), actor: ID, fields: z.string() });
const FIELDS = {
  id: 't.id AS id',
  name: 't.name AS name',
  date: 't.created_at AS date',
  status: "CASE WHEN t.archived THEN 'archived' ELSE 'active' END AS status",
  owner: '(t.owner_id=$1) AS owner',
} as const;
type TrackerRow = { id: string; owner_id: string; name: string; time_zone: string; archived: boolean; created_at: Date };
const trackerDto = (tracker: TrackerRow, actor: string) => ({
  id: tracker.id, name: tracker.name, owner: tracker.owner_id === actor, timeZone: tracker.time_zone,
  archived: tracker.archived, date: tracker.created_at,
});

@Injectable()
export class TrackerService {
  constructor(private readonly db: Database, private readonly settings: SettingsService) {}

  async assertEnabled() {
    if (!(await this.settings.read()).TRACKER_ENABLED) throw new NotFoundException('This tool is currently unavailable.');
  }

  private async lookup(actor: string, id: string, client?: PoolClient, owner = false) {
    const sql = `SELECT t.id,t.owner_id,t.name,t.time_zone,t.archived,t.created_at
      FROM consistency.trackers t JOIN consistency.memberships m ON m.tracker_id=t.id
      WHERE m.account_id=$1 AND m.active AND t.id=$2 AND (NOT $3::boolean OR t.owner_id=$1)
      ${client ? 'FOR SHARE OF t FOR UPDATE OF m' : ''}`;
    const { rows } = await (client ? client.query<TrackerRow>(sql, [actor, id, owner]) : this.db.query<TrackerRow>(sql, [actor, id, owner]));
    if (!rows[0]) throw new NotFoundException('Tracker not found.');
    return rows[0];
  }

  async list(actor: string, query: z.infer<typeof LIST_QUERY>) {
    const requested = [...new Set((query.fields ?? 'id,name,date,status').split(',').map(value => value.trim()))].sort();
    if (requested.some(key => !Object.prototype.hasOwnProperty.call(FIELDS, key))) {
      throw new BadRequestException('Unknown tracker field.');
    }
    const projection = requested.map(key => FIELDS[key as keyof typeof FIELDS]).join(',');
    const config = await this.settings.read();
    const limit = Math.min(query.limit ?? config.LIST_BATCH_SIZE, config.MAX_LIST_BATCH_SIZE);
    const archived = query.archived === 'true';
    let cursor: z.infer<typeof CURSOR> | null = null;
    if (query.cursor) {
      try { cursor = CURSOR.parse(JSON.parse(Buffer.from(query.cursor, 'base64url').toString('utf8'))); }
      catch { throw new BadRequestException('The list cursor is invalid.'); }
      if (cursor.archived !== archived || cursor.actor !== actor || cursor.fields !== requested.join(',')) {
        throw new BadRequestException('The list query has changed.');
      }
    }
    const { rows } = await this.db.query<{ internal_id: string; internal_created: string }>(
      `SELECT ${projection}, t.id AS internal_id,
      to_char(t.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS internal_created FROM consistency.trackers t
      JOIN consistency.memberships m ON m.tracker_id=t.id AND m.account_id=$1 AND m.active
      WHERE t.archived=$2 AND ($3::timestamptz IS NULL OR (t.created_at,t.id)<($3::timestamptz,$4::uuid))
      ORDER BY t.created_at DESC,t.id DESC LIMIT $5`, [actor, archived, cursor?.created ?? null, cursor?.id ?? null, limit + 1],
    );
    const last = rows[limit - 1];
    const nextCursor = rows.length > limit ? Buffer.from(JSON.stringify({
      id: last.internal_id, created: last.internal_created, archived, actor, fields: requested.join(','),
    })).toString('base64url') : null;
    const items = rows.slice(0, limit).map(row => Object.fromEntries(requested.map(key => [key, Reflect.get(row, key)])));
    return { items, nextCursor };
  }

  async create(actor: string, input: z.infer<typeof NEW_TRACKER>) {
    return this.db.transaction(async client => {
      const { rows } = await client.query<TrackerRow>(
        'INSERT INTO consistency.trackers(owner_id,name,time_zone) VALUES($1,$2,$3) RETURNING id,owner_id,name,time_zone,archived,created_at',
        [actor, input.name, input.timeZone],
      );
      await client.query('INSERT INTO consistency.memberships(tracker_id,account_id) VALUES($1,$2)', [rows[0].id, actor]);
      return trackerDto(rows[0], actor);
    });
  }

  async detail(actor: string, id: string) { return trackerDto(await this.lookup(actor, id), actor); }

  async edit(actor: string, id: string, input: z.infer<typeof TRACKER_EDIT>) {
    const { rows } = await this.db.query<TrackerRow>(
      'UPDATE consistency.trackers SET name=COALESCE($3,name), archived=COALESCE($4,archived) WHERE id=$1 AND owner_id=$2 RETURNING id,owner_id,name,time_zone,archived,created_at',
      [id, actor, input.name ?? null, input.archived ?? null],
    );
    if (!rows[0]) throw new NotFoundException('Tracker not found.');
    return trackerDto(rows[0], actor);
  }

  async members(actor: string, id: string) {
    await this.lookup(actor, id, undefined, true);
    const { rows } = await this.db.query(
      'SELECT a.id,a.display_name AS name,a.email FROM consistency.memberships m JOIN platform.accounts a ON a.id=m.account_id WHERE m.tracker_id=$1 AND m.active ORDER BY a.display_name,a.id',
      [id],
    );
    return rows;
  }

  async add(actor: string, id: string, email: string) {
    await this.db.transaction(async client => {
      const tracker = await this.lookup(actor, id, client, true);
      if (tracker.archived) throw new ConflictException('Restore the tracker before changing its roster.');
      const found = await client.query<{ id: string }>('SELECT id FROM platform.accounts WHERE email=$1 AND enabled', [email]);
      if (!found.rows[0]) throw new NotFoundException('Could not add that account.');
      await client.query('INSERT INTO consistency.memberships(tracker_id,account_id) VALUES($1,$2) ON CONFLICT(tracker_id,account_id) DO UPDATE SET active=true', [id, found.rows[0].id]);
    });
  }

  async remove(actor: string, id: string, member: string) {
    if (actor === member) throw new BadRequestException('The tracker owner stays a member.');
    await this.db.transaction(async client => {
      const tracker = await this.lookup(actor, id, client, true);
      if (tracker.archived) throw new ConflictException('Restore the tracker before changing its roster.');
      await client.query('UPDATE consistency.memberships SET active=false WHERE tracker_id=$1 AND account_id=$2', [id, member]);
    });
  }

  async heatmap(actor: string, id: string) {
    return this.db.transaction(async client => {
      const tracker = await this.lookup(actor, id, client);
      const today = trackerToday(tracker.time_zone);
      const start = yearWindow(today);
      const { rows } = await client.query<{ local_date: string }>(
        'SELECT local_date::text FROM consistency.check_ins WHERE tracker_id=$1 AND member_id=$2 AND local_date BETWEEN $3 AND $4 ORDER BY local_date',
        [id, actor, start, today],
      );
      const streak = await client.query<{ current: number }>(`
        WITH ordered AS (
          SELECT local_date, max(local_date) OVER () AS last_day,
                 row_number() OVER (ORDER BY local_date DESC) AS position
          FROM consistency.check_ins WHERE tracker_id=$1 AND member_id=$2 AND local_date<=$3::date
        )
        SELECT count(*)::int AS current FROM ordered
        WHERE last_day >= $3::date - 1 AND last_day - local_date = position - 1
      `, [id, actor, today]);
      const days = rows.map(row => row.local_date);
      return { today, start, timeZone: tracker.time_zone, days, ...summarize(days, today), current: streak.rows[0].current };
    });
  }

  async checkIn(actor: string, id: string, date: string, complete: boolean) {
    return this.db.transaction(async client => {
      const tracker = await this.lookup(actor, id, client);
      if (tracker.archived) throw new ConflictException('Archived trackers are read-only.');
      if (date > trackerToday(tracker.time_zone)) throw new BadRequestException('Future days cannot be checked in.');
      if (complete) await client.query('INSERT INTO consistency.check_ins(tracker_id,member_id,local_date) VALUES($1,$2,$3) ON CONFLICT DO NOTHING', [id, actor, date]);
      else await client.query('DELETE FROM consistency.check_ins WHERE tracker_id=$1 AND member_id=$2 AND local_date=$3', [id, actor, date]);
      return { date, complete };
    });
  }
}

@Controller('trackers')
export class TrackerController {
  constructor(private readonly auth: AuthService, private readonly trackers: TrackerService) {}

  private async access(request: Request, write = false) {
    const account = await this.auth.require(request, { write });
    await this.trackers.assertEnabled();
    return account.id;
  }

  @Get()
  async list(@Req() req: Request, @Query() query: unknown) { return this.trackers.list(await this.access(req), parse(LIST_QUERY, query)); }

  @Post()
  async create(@Req() req: Request, @Body() body: unknown) { return this.trackers.create(await this.access(req, true), parse(NEW_TRACKER, body)); }

  @Get(':id')
  async detail(@Req() req: Request, @Param('id') id: string) { return this.trackers.detail(await this.access(req), parse(ID, id)); }

  @Patch(':id')
  async edit(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) { return this.trackers.edit(await this.access(req, true), parse(ID, id), parse(TRACKER_EDIT, body)); }

  @Get(':id/heatmap')
  async heatmap(@Req() req: Request, @Param('id') id: string) { return this.trackers.heatmap(await this.access(req), parse(ID, id)); }

  @Put(':id/check-ins/:date')
  async checkIn(@Req() req: Request, @Param('id') id: string, @Param('date') date: string, @Body() body: unknown) {
    return this.trackers.checkIn(await this.access(req, true), parse(ID, id), parse(DAY, date), parse(CHECK_IN, body).complete);
  }

  @Get(':id/members')
  async members(@Req() req: Request, @Param('id') id: string) { return this.trackers.members(await this.access(req), parse(ID, id)); }

  @Post(':id/members')
  @HttpCode(204)
  async add(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) { await this.trackers.add(await this.access(req, true), parse(ID, id), parse(ADD_MEMBER, body).email); }

  @Delete(':id/members/:member')
  @HttpCode(204)
  async remove(@Req() req: Request, @Param('id') id: string, @Param('member') member: string) {
    await this.trackers.remove(await this.access(req, true), parse(ID, id), parse(ID, member));
  }
}

@Module({ imports: [DatabaseModule, AuthModule], controllers: [TrackerController], providers: [TrackerService] })
export class ConsistencyModule {}
