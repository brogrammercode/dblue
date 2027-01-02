import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, Injectable, Module, NotFoundException, Param, Patch, Post, Put, Query, Req } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Request } from 'express';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { MAX_TASK_TITLE_LENGTH, MAX_TRACKER_NAME_LENGTH } from '@dblue/constants';
import { Database, DatabaseModule } from '../../database/database';
import { parse } from '../../http';
import { AuthModule, AuthService } from '../auth/auth';
import { enqueueNotification, NOTIFICATION_EVENT } from '../notifications/outbox';
import { SettingsService } from '../platform/settings';
import { DAY, MONTH, intensityLevel, monthWindow, summarize, trackerToday } from './calendar';

const ID = z.uuid();
const NAME = z.string().trim().min(1).max(MAX_TRACKER_NAME_LENGTH);
const TITLE = z.string().trim().min(1).max(MAX_TASK_TITLE_LENGTH);
const TIME_ZONE = z.string().min(1).max(90).refine(value => {
  try { new Intl.DateTimeFormat('en', { timeZone: value }); return true; } catch { return false; }
}, 'Select a valid time zone.');
const NEW_TRACKER = z.strictObject({ name: NAME, timeZone: TIME_ZONE });
const TRACKER_EDIT = z.strictObject({ name: NAME.optional(), archived: z.boolean().optional() })
  .refine(value => value.name !== undefined || value.archived !== undefined);
const ADD_MEMBER = z.strictObject({ email: z.email().max(254).transform(email => email.toLowerCase()) });
const CHECK_IN = z.strictObject({ complete: z.boolean() });
const HEATMAP_QUERY = z.strictObject({
  month: MONTH.optional(),
  memberId: ID.optional(),
});
const DAY_QUERY = z.strictObject({
  memberId: ID.optional(),
});
const NEW_TASK = z.strictObject({
  title: TITLE,
  repeatable: z.boolean().default(false),
  assignedDate: DAY.optional(),
});
const EDIT_TASK = z.strictObject({
  title: TITLE.optional(),
  repeatable: z.boolean().optional(),
  effectiveDate: DAY.optional(),
}).refine(value => value.title !== undefined || value.repeatable !== undefined);
const DAY_TASK_STATUS = z.strictObject({
  status: z.enum(['done', 'open', 'skipped']),
});
const VISIBILITY_BODY = z.strictObject({
  visibility: z.enum(['private', 'members']),
});
const MONTH_QUERY = z.strictObject({ month: MONTH });
type Visibility = z.infer<typeof VISIBILITY_BODY>['visibility'];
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
type TaskRow = {
  id: string;
  title: string;
  repeatable: boolean;
  assigned_date: string;
  repeat_started_on: string | null;
  repeat_ended_on: string | null;
  completed_date: string | null;
  done_today: boolean;
};
type DayTaskRow = {
  id: string;
  title: string;
  repeatable: boolean;
  assigned_date: string;
  repeat_started_on: string | null;
  repeat_ended_on: string | null;
  log_status: 'done' | 'skipped' | null;
  completed_date: string | null;
};

const trackerDto = (tracker: TrackerRow, actor: string) => ({
  id: tracker.id, name: tracker.name, owner: tracker.owner_id === actor, timeZone: tracker.time_zone,
  archived: tracker.archived, date: tracker.created_at,
});

function isTaskActiveOnDate(task: {
  repeatable: boolean;
  assigned_date: string;
  repeat_started_on: string | null;
  repeat_ended_on: string | null;
  log_status: 'done' | 'skipped' | null;
}, date: string): boolean {
  if (task.log_status === 'skipped') return false;
  if (task.log_status === 'done') return true;
  if (task.repeatable) {
    if (!task.repeat_started_on) return false;
    if (date < task.repeat_started_on) return false;
    if (task.repeat_ended_on && date > task.repeat_ended_on) return false;
    return true;
  }
  if (task.repeat_started_on && task.repeat_ended_on) {
    return date >= task.repeat_started_on && date < task.repeat_ended_on;
  }
  return task.assigned_date === date;
}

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

  private async assertMember(trackerId: string, memberId: string, client?: PoolClient) {
    const sql = 'SELECT 1 FROM consistency.memberships WHERE tracker_id=$1 AND account_id=$2 AND active';
    const { rows } = await (client ? client.query(sql, [trackerId, memberId]) : this.db.query(sql, [trackerId, memberId]));
    if (!rows[0]) throw new NotFoundException('Member not found in this tracker.');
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
    return this.db.transaction(async client => {
      const prior = await client.query<{ archived: boolean }>(
        'SELECT archived FROM consistency.trackers WHERE id=$1 AND owner_id=$2 FOR UPDATE', [id, actor],
      );
      if (!prior.rows[0]) throw new NotFoundException('Tracker not found.');
      const { rows } = await client.query<TrackerRow>(
        'UPDATE consistency.trackers SET name=COALESCE($3,name), archived=COALESCE($4,archived) WHERE id=$1 AND owner_id=$2 RETURNING id,owner_id,name,time_zone,archived,created_at',
        [id, actor, input.name ?? null, input.archived ?? null],
      );
      const tracker = rows[0];
      if (tracker.archived !== prior.rows[0].archived) {
        await client.query(
          `INSERT INTO notifications.outbox_events(event_key,source_id,tracker_id,recipient_id)
           SELECT $1,$2,m.tracker_id,m.account_id FROM consistency.memberships m
           JOIN platform.accounts a ON a.id=m.account_id AND a.enabled
           WHERE m.tracker_id=$3 AND m.account_id<>$4 AND m.active`,
          [tracker.archived ? NOTIFICATION_EVENT.TRACKER_ARCHIVED : NOTIFICATION_EVENT.TRACKER_RESTORED, randomUUID(), id, actor],
        );
      }
      return trackerDto(tracker, actor);
    });
  }

  async members(actor: string, id: string) {
    await this.lookup(actor, id, undefined, true);
    const { rows } = await this.db.query(
      'SELECT a.id,a.display_name AS name,a.email,a.avatar_url AS "avatarUrl" FROM consistency.memberships m JOIN platform.accounts a ON a.id=m.account_id WHERE m.tracker_id=$1 AND m.active ORDER BY a.display_name,a.id',
      [id],
    );
    return rows;
  }

  async heatmapMembers(actor: string, id: string, month: string) {
    await this.lookup(actor, id);
    const { rows } = await this.db.query(
      `SELECT a.id, a.display_name AS name, a.avatar_url AS "avatarUrl"
       FROM consistency.memberships m JOIN platform.accounts a ON a.id=m.account_id
       LEFT JOIN consistency.month_settings s
         ON s.tracker_id=m.tracker_id AND s.member_id=m.account_id AND s.month_start=$3
       WHERE m.tracker_id=$1 AND m.active AND m.account_id<>$2
         AND COALESCE(s.visibility, 'members')='members'
         AND EXISTS (
           SELECT 1 FROM consistency.memberships
           WHERE tracker_id=$1 AND account_id=$2 AND active
         )
       ORDER BY a.display_name, a.id`,
      [id, actor, monthWindow(month).start],
    );
    return rows;
  }

  private async monthVisibility(client: PoolClient, id: string, memberId: string, monthStart: string): Promise<Visibility> {
    const { rows } = await client.query<{ visibility: Visibility }>(
      'SELECT visibility FROM consistency.month_settings WHERE tracker_id=$1 AND member_id=$2 AND month_start=$3',
      [id, memberId, monthStart],
    );
    return rows[0]?.visibility ?? 'members';
  }

  async add(actor: string, id: string, email: string) {
    await this.db.transaction(async client => {
      const tracker = await this.lookup(actor, id, client, true);
      if (tracker.archived) throw new ConflictException('Restore the tracker before changing its roster.');
      const found = await client.query<{ id: string }>('SELECT id FROM platform.accounts WHERE email=$1 AND enabled', [email]);
      if (!found.rows[0]) throw new NotFoundException('Could not add that account.');
      const recipientId = found.rows[0].id;
      const changed = await client.query(
        `INSERT INTO consistency.memberships(tracker_id,account_id) VALUES($1,$2)
         ON CONFLICT(tracker_id,account_id) DO UPDATE SET active=true WHERE NOT consistency.memberships.active`,
        [id, recipientId],
      );
      if (changed.rowCount && recipientId !== actor) {
        await enqueueNotification(client, {
          type: NOTIFICATION_EVENT.TRACKER_ACCESS_GRANTED, sourceId: randomUUID(), trackerId: id, recipientId,
        });
      }
    });
  }

  async remove(actor: string, id: string, member: string) {
    if (actor === member) throw new BadRequestException('The tracker owner stays a member.');
    await this.db.transaction(async client => {
      const tracker = await this.lookup(actor, id, client, true);
      if (tracker.archived) throw new ConflictException('Restore the tracker before changing its roster.');
      const changed = await client.query(
        'UPDATE consistency.memberships SET active=false WHERE tracker_id=$1 AND account_id=$2 AND active',
        [id, member],
      );
      if (changed.rowCount) {
        await enqueueNotification(client, {
          type: NOTIFICATION_EVENT.TRACKER_ACCESS_REMOVED, sourceId: randomUUID(), trackerId: id, recipientId: member,
        });
      }
    });
  }

  private async loadTasksWithLogs(client: PoolClient, trackerId: string, memberId: string, start: string, end: string) {
    const tasksRes = await client.query<{
      id: string;
      title: string;
      repeatable: boolean;
      assigned_date: string;
      repeat_started_on: string | null;
      repeat_ended_on: string | null;
      shared_by_default: boolean;
    }>(
      `SELECT id, repeatable, assigned_date::text, repeat_started_on::text, repeat_ended_on::text, shared_by_default
       FROM consistency.tasks
       WHERE tracker_id=$1 AND member_id=$2
       ORDER BY repeatable DESC, assigned_date DESC, created_at ASC`,
      [trackerId, memberId],
    );
    const logsRes = await client.query<{ task_id: string; local_date: string; status: 'done' | 'skipped' }>(
      `SELECT l.task_id, l.local_date::text, l.status
       FROM consistency.task_logs l
       JOIN consistency.tasks t ON t.id=l.task_id
       WHERE t.tracker_id=$1 AND t.member_id=$2 AND l.local_date BETWEEN $3 AND $4`,
      [trackerId, memberId, start, end],
    );
    const logMap = new Map<string, 'done' | 'skipped'>();
    for (const row of logsRes.rows) logMap.set(`${row.task_id}:${row.local_date}`, row.status);
    return { tasks: tasksRes.rows, logMap };
  }

  async heatmap(actor: string, id: string, query: z.infer<typeof HEATMAP_QUERY>) {
    return this.db.transaction(async client => {
      const tracker = await this.lookup(actor, id, client);
      const targetMember = query.memberId ?? actor;
      const isSelf = targetMember === actor;
      if (!isSelf) await this.assertMember(id, targetMember, client);

      const today = trackerToday(tracker.time_zone);
      const month = query.month ?? today.slice(0, 7);
      const win = monthWindow(month);
      const monthVisibility = await this.monthVisibility(client, id, targetMember, win.start);
      if (!isSelf && monthVisibility === 'private') throw new NotFoundException('Heatmap not found.');

      const checkInsRes = await client.query<{ local_date: string; shared_by_default: boolean }>(
        'SELECT local_date::text, shared_by_default FROM consistency.check_ins WHERE tracker_id=$1 AND member_id=$2 AND local_date BETWEEN $3 AND $4',
        [id, targetMember, win.start, win.end],
      );
      const visRes = await client.query<{ local_date: string; visibility: 'private' | 'members' }>(
        'SELECT local_date::text, visibility FROM consistency.day_settings WHERE tracker_id=$1 AND member_id=$2 AND local_date BETWEEN $3 AND $4',
        [id, targetMember, win.start, win.end],
      );
      const loaded = await this.loadTasksWithLogs(client, id, targetMember, win.start, win.end);

      const checkIns = new Map(checkInsRes.rows.map(r => [r.local_date, r.shared_by_default]));
      const visMap = new Map(visRes.rows.map(r => [r.local_date, r.visibility]));

      let perfectDays = 0;
      let totalTasks = 0;
      let completedTasks = 0;
      let activeDaysWithTasks = 0;
      let pctSum = 0;
      const activeCompletedDates: string[] = [];

      const cells = win.dates.map(date => {
        let total = 0;
        let completed = 0;
        let sharedByDefault = checkIns.get(date) !== false;
        for (const task of loaded.tasks) {
          const logStatus = loaded.logMap.get(`${task.id}:${date}`) ?? null;
          if (isTaskActiveOnDate({ ...task, log_status: logStatus }, date)) {
            total++;
            if (logStatus === 'done') completed++;
            sharedByDefault &&= task.shared_by_default;
          }
        }
        const visibility = visMap.get(date) ?? (sharedByDefault ? 'members' : 'private');
        const locked = !isSelf && visibility !== 'members';
        if (locked) {
          return { date, total: 0, completed: 0, percent: 0, level: 0 as const, visibility, locked: true };
        }
        // Preserve legacy binary check-ins on days that have no tasks yet.
        if (total === 0 && checkIns.has(date)) {
          total = 1;
          completed = 1;
        }
        const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
        const level = intensityLevel(completed, total);
        if (completed > 0) activeCompletedDates.push(date);
        if (date <= today && total > 0) {
          activeDaysWithTasks++;
          pctSum += percent;
          totalTasks += total;
          completedTasks += completed;
          if (completed === total) perfectDays++;
        }
        return { date, total, completed, percent, level, visibility, locked: false };
      });

      const rate = activeDaysWithTasks > 0 ? Math.round(pctSum / activeDaysWithTasks) : 0;
      const summary = summarize(activeCompletedDates, today);
      let currentStreak = summary.current;
      if (isSelf) {
        const streakRes = await client.query<{ current: number }>(`
          WITH completed_dates AS (
            SELECT local_date FROM consistency.check_ins
            WHERE tracker_id=$1 AND member_id=$2 AND local_date<=$3::date
            UNION
            SELECT l.local_date FROM consistency.task_logs l
            JOIN consistency.tasks t ON t.id=l.task_id
            WHERE t.tracker_id=$1 AND t.member_id=$2 AND l.status='done' AND l.local_date<=$3::date
          ), ordered AS (
            SELECT local_date, max(local_date) OVER () AS last_day,
                   row_number() OVER (ORDER BY local_date DESC) AS position
            FROM completed_dates
          )
          SELECT count(*)::int AS current FROM ordered
          WHERE last_day >= $3::date - 1 AND last_day - local_date = position - 1
        `, [id, targetMember, today]);
        currentStreak = streakRes.rows[0]?.current ?? 0;
      }
      return {
        today,
        month: win.month,
        start: win.start,
        end: win.end,
        timeZone: tracker.time_zone,
        memberId: targetMember,
        monthVisibility,
        days: activeCompletedDates,
        cells,
        completed: summary.completed,
        current: currentStreak,
        longest: summary.longest,
        perfectDays,
        totalTasks,
        completedTasks,
        rate,
      };
    });
  }

  async listTasks(actor: string, id: string) {
    return this.db.transaction(async client => {
      const tracker = await this.lookup(actor, id, client);
      const today = trackerToday(tracker.time_zone);
      const { rows } = await client.query<TaskRow>(
        `SELECT t.id, t.title, t.repeatable, t.assigned_date::text,
                t.repeat_started_on::text, t.repeat_ended_on::text,
                (SELECT max(l.local_date)::text FROM consistency.task_logs l WHERE l.task_id=t.id AND l.status='done') AS completed_date,
                EXISTS (SELECT 1 FROM consistency.task_logs l WHERE l.task_id=t.id AND l.local_date=$3::date AND l.status='done') AS done_today
         FROM consistency.tasks t
         WHERE t.tracker_id=$1 AND t.member_id=$2
         ORDER BY t.repeatable DESC, t.assigned_date DESC, t.created_at ASC`,
        [id, actor, today],
      );
      return rows.map(row => ({
        id: row.id,
        title: row.title,
        repeatable: row.repeatable,
        wasRepeatable: Boolean(row.repeat_started_on),
        assignedDate: row.assigned_date,
        repeatStartedOn: row.repeat_started_on,
        repeatEndedOn: row.repeat_ended_on,
        completedDate: row.completed_date,
        doneToday: row.done_today,
      }));
    });
  }

  async createTask(actor: string, id: string, input: z.infer<typeof NEW_TASK>) {
    return this.db.transaction(async client => {
      const tracker = await this.lookup(actor, id, client);
      if (tracker.archived) throw new ConflictException('Archived trackers are read-only.');
      const today = trackerToday(tracker.time_zone);
      const assignedDate = input.assignedDate ?? today;
      if (assignedDate > today) throw new BadRequestException('Future days cannot receive tasks.');
      const repeatStartedOn = input.repeatable ? assignedDate : null;
      const { rows } = await client.query<{
        id: string; title: string; repeatable: boolean; assigned_date: string;
        repeat_started_on: string | null; repeat_ended_on: string | null;
      }>(
        `INSERT INTO consistency.tasks(tracker_id, member_id, title, repeatable, assigned_date, repeat_started_on, shared_by_default)
         VALUES($1,$2,$3,$4,$5,$6,true)
         RETURNING id, title, repeatable, assigned_date::text, repeat_started_on::text, repeat_ended_on::text`,
        [id, actor, input.title, input.repeatable, assignedDate, repeatStartedOn],
      );
      const row = rows[0];
      return {
        id: row.id,
        title: row.title,
        repeatable: row.repeatable,
        wasRepeatable: Boolean(row.repeat_started_on),
        assignedDate: row.assigned_date,
        repeatStartedOn: row.repeat_started_on,
        repeatEndedOn: row.repeat_ended_on,
        completedDate: null,
        doneToday: false,
      };
    });
  }

  async editTask(actor: string, id: string, taskId: string, input: z.infer<typeof EDIT_TASK>) {
    return this.db.transaction(async client => {
      const tracker = await this.lookup(actor, id, client);
      if (tracker.archived) throw new ConflictException('Archived trackers are read-only.');
      const today = trackerToday(tracker.time_zone);
      const existing = await client.query<{
        id: string; title: string; repeatable: boolean; assigned_date: string;
        repeat_started_on: string | null; repeat_ended_on: string | null;
      }>(
        `SELECT id, title, repeatable, assigned_date::text, repeat_started_on::text, repeat_ended_on::text
         FROM consistency.tasks WHERE id=$1 AND tracker_id=$2 AND member_id=$3`,
        [taskId, id, actor],
      );
      if (!existing.rows[0]) throw new NotFoundException('Task not found.');
      const cur = existing.rows[0];
      const nextTitle = input.title ?? cur.title;
      let nextRepeatable = cur.repeatable;
      let nextStarted = cur.repeat_started_on;
      let nextEnded = cur.repeat_ended_on;

      if (input.repeatable !== undefined && input.repeatable !== cur.repeatable) {
        const eff = input.effectiveDate ?? today;
        if (input.repeatable) {
          nextRepeatable = true;
          nextStarted = cur.repeat_started_on ?? eff;
          nextEnded = null;
        } else {
          nextRepeatable = false;
          nextEnded = eff;
        }
      }

      const { rows } = await client.query<{
        id: string; title: string; repeatable: boolean; assigned_date: string;
        repeat_started_on: string | null; repeat_ended_on: string | null;
      }>(
        `UPDATE consistency.tasks
         SET title=$4, repeatable=$5, repeat_started_on=$6, repeat_ended_on=$7
         WHERE id=$1 AND tracker_id=$2 AND member_id=$3
         RETURNING id, title, repeatable, assigned_date::text, repeat_started_on::text, repeat_ended_on::text`,
        [taskId, id, actor, nextTitle, nextRepeatable, nextStarted, nextEnded],
      );
      const row = rows[0];
      return {
        id: row.id,
        title: row.title,
        repeatable: row.repeatable,
        wasRepeatable: Boolean(row.repeat_started_on),
        assignedDate: row.assigned_date,
        repeatStartedOn: row.repeat_started_on,
        repeatEndedOn: row.repeat_ended_on,
        completedDate: null,
        doneToday: false,
      };
    });
  }

  async deleteTask(actor: string, id: string, taskId: string) {
    return this.db.transaction(async client => {
      const tracker = await this.lookup(actor, id, client);
      if (tracker.archived) throw new ConflictException('Archived trackers are read-only.');
      const res = await client.query('DELETE FROM consistency.tasks WHERE id=$1 AND tracker_id=$2 AND member_id=$3', [taskId, id, actor]);
      if (res.rowCount === 0) throw new NotFoundException('Task not found.');
    });
  }

  async dayDetail(actor: string, id: string, date: string, query: z.infer<typeof DAY_QUERY>) {
    return this.db.transaction(async client => {
      await this.lookup(actor, id, client);
      const targetMember = query.memberId ?? actor;
      const isSelf = targetMember === actor;
      const lockedDay = (visibility: Visibility) => ({
        date, visibility, locked: true, total: 0, completed: 0, percent: 0, level: 0 as const, tasks: [],
      });
      if (!isSelf) {
        await this.assertMember(id, targetMember, client);
        if (await this.monthVisibility(client, id, targetMember, monthWindow(date.slice(0, 7)).start) === 'private') {
          return lockedDay('private');
        }
      }

      const visRes = await client.query<{ visibility: Visibility | null; shared_by_default: boolean }>(
        `SELECT
           (SELECT visibility FROM consistency.day_settings WHERE tracker_id=$1 AND member_id=$2 AND local_date=$3),
           COALESCE((SELECT shared_by_default FROM consistency.check_ins WHERE tracker_id=$1 AND member_id=$2 AND local_date=$3), true) AS shared_by_default`,
        [id, targetMember, date],
      );
      const choice = visRes.rows[0];
      if (!isSelf && choice.visibility === 'private') return lockedDay('private');

      const { rows } = await client.query<DayTaskRow & { shared_by_default: boolean }>(
        `SELECT t.id, t.title, t.repeatable, t.assigned_date::text,
                t.repeat_started_on::text, t.repeat_ended_on::text, t.shared_by_default,
                l.status AS log_status,
                CASE WHEN $4::boolean THEN
                  (SELECT max(ll.local_date)::text FROM consistency.task_logs ll WHERE ll.task_id=t.id AND ll.status='done')
                  WHEN l.status='done' THEN l.local_date::text
                END AS completed_date
         FROM consistency.tasks t
         LEFT JOIN consistency.task_logs l ON l.task_id=t.id AND l.local_date=$3::date
         WHERE t.tracker_id=$1 AND t.member_id=$2
         ORDER BY t.repeatable DESC, t.assigned_date DESC, t.created_at ASC`,
        [id, targetMember, date, isSelf],
      );

      const activeTasks = rows.filter(row => isTaskActiveOnDate(row, date));
      const sharedByDefault = choice.shared_by_default && activeTasks.every(task => task.shared_by_default);
      const visibility = choice.visibility ?? (sharedByDefault ? 'members' : 'private');
      if (!isSelf && visibility === 'private') return lockedDay(visibility);

      const tasks = activeTasks
        .map(row => ({
          id: row.id,
          title: row.title,
          repeatable: row.repeatable,
          wasRepeatable: Boolean(row.repeat_started_on),
          assignedDate: row.assigned_date,
          repeatStartedOn: row.repeat_started_on,
          repeatEndedOn: row.repeat_ended_on,
          completedDate: row.completed_date,
          status: (row.log_status === 'done' ? 'done' : 'open') as 'done' | 'open',
          done: row.log_status === 'done',
        }));

      const total = tasks.length;
      const completed = tasks.filter(task => task.done).length;
      const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
      const level = intensityLevel(completed, total);

      return { date, visibility, locked: false, total, completed, percent, level, tasks };
    });
  }

  async setDayTaskStatus(actor: string, id: string, date: string, taskId: string, status: 'done' | 'open' | 'skipped') {
    return this.db.transaction(async client => {
      const tracker = await this.lookup(actor, id, client);
      if (tracker.archived) throw new ConflictException('Archived trackers are read-only.');
      if (date > trackerToday(tracker.time_zone)) throw new BadRequestException('Future days cannot be updated.');
      const owned = await client.query('SELECT 1 FROM consistency.tasks WHERE id=$1 AND tracker_id=$2 AND member_id=$3', [taskId, id, actor]);
      if (!owned.rows[0]) throw new NotFoundException('Task not found.');
      if (status === 'open') {
        await client.query('DELETE FROM consistency.task_logs WHERE task_id=$1 AND local_date=$2', [taskId, date]);
      } else {
        await client.query(
          `INSERT INTO consistency.task_logs(task_id, local_date, status, completed_at)
           VALUES($1,$2,$3,CASE WHEN $3='done' THEN now() ELSE NULL END)
           ON CONFLICT(task_id, local_date) DO UPDATE
           SET status=EXCLUDED.status, completed_at=EXCLUDED.completed_at`,
          [taskId, date, status],
        );
      }
      return { date, taskId, status };
    });
  }

  async setDayVisibility(actor: string, id: string, date: string, visibility: Visibility) {
    return this.db.transaction(async client => {
      const tracker = await this.lookup(actor, id, client);
      if (tracker.archived) throw new ConflictException('Archived trackers are read-only.');
      await client.query(
        `INSERT INTO consistency.day_settings(tracker_id, member_id, local_date, visibility)
         VALUES($1,$2,$3,$4)
         ON CONFLICT(tracker_id, member_id, local_date) DO UPDATE SET visibility=EXCLUDED.visibility`,
        [id, actor, date, visibility],
      );
      return { date, visibility };
    });
  }

  async setMonthVisibility(actor: string, id: string, month: string, visibility: Visibility) {
    return this.db.transaction(async client => {
      const tracker = await this.lookup(actor, id, client);
      if (tracker.archived) throw new ConflictException('Archived trackers are read-only.');
      await client.query(
        `INSERT INTO consistency.month_settings(tracker_id, member_id, month_start, visibility)
         VALUES($1,$2,$3,$4)
         ON CONFLICT(tracker_id, member_id, month_start) DO UPDATE SET visibility=EXCLUDED.visibility`,
        [id, actor, monthWindow(month).start, visibility],
      );
      return { month, visibility };
    });
  }

  async completeAllDay(actor: string, id: string, date: string, complete: boolean) {
    return this.db.transaction(async client => {
      const tracker = await this.lookup(actor, id, client);
      if (tracker.archived) throw new ConflictException('Archived trackers are read-only.');
      if (date > trackerToday(tracker.time_zone)) throw new BadRequestException('Future days cannot be updated.');
      const { rows } = await client.query<DayTaskRow>(
        `SELECT t.id, t.title, t.repeatable, t.assigned_date::text,
                t.repeat_started_on::text, t.repeat_ended_on::text,
                l.status AS log_status, NULL::text AS completed_date
         FROM consistency.tasks t
         LEFT JOIN consistency.task_logs l ON l.task_id=t.id AND l.local_date=$3::date
         WHERE t.tracker_id=$1 AND t.member_id=$2`,
        [id, actor, date],
      );
      const activeIds = rows.filter(row => isTaskActiveOnDate(row, date)).map(row => row.id);
      if (activeIds.length > 0) {
        if (complete) {
          await client.query(
            `INSERT INTO consistency.task_logs(task_id, local_date, status, completed_at)
             SELECT unnest($1::uuid[]), $2::date, 'done', now()
             ON CONFLICT(task_id, local_date) DO UPDATE SET status='done', completed_at=now()`,
            [activeIds, date],
          );
        } else {
          await client.query(
            "DELETE FROM consistency.task_logs WHERE task_id = ANY($1::uuid[]) AND local_date=$2::date AND status='done'",
            [activeIds, date],
          );
        }
      }
      return { date, complete, updated: activeIds.length };
    });
  }

  async checkIn(actor: string, id: string, date: string, complete: boolean) {
    return this.db.transaction(async client => {
      const tracker = await this.lookup(actor, id, client);
      if (tracker.archived) throw new ConflictException('Archived trackers are read-only.');
      if (date > trackerToday(tracker.time_zone)) throw new BadRequestException('Future days cannot be checked in.');
      if (complete) await client.query('INSERT INTO consistency.check_ins(tracker_id,member_id,local_date,shared_by_default) VALUES($1,$2,$3,true) ON CONFLICT DO NOTHING', [id, actor, date]);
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
  async heatmap(@Req() req: Request, @Param('id') id: string, @Query() query: unknown) {
    return this.trackers.heatmap(await this.access(req), parse(ID, id), parse(HEATMAP_QUERY, query));
  }

  @Get(':id/heatmap/members')
  async heatmapMembers(@Req() req: Request, @Param('id') id: string, @Query() query: unknown) {
    return this.trackers.heatmapMembers(await this.access(req), parse(ID, id), parse(MONTH_QUERY, query).month);
  }

  @Put(':id/months/:month/visibility')
  async setMonthVisibility(@Req() req: Request, @Param('id') id: string, @Param('month') month: string, @Body() body: unknown) {
    return this.trackers.setMonthVisibility(await this.access(req, true), parse(ID, id), parse(MONTH, month), parse(VISIBILITY_BODY, body).visibility);
  }

  @Get(':id/tasks')
  async listTasks(@Req() req: Request, @Param('id') id: string) {
    return this.trackers.listTasks(await this.access(req), parse(ID, id));
  }

  @Post(':id/tasks')
  async createTask(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    return this.trackers.createTask(await this.access(req, true), parse(ID, id), parse(NEW_TASK, body));
  }

  @Patch(':id/tasks/:taskId')
  async editTask(@Req() req: Request, @Param('id') id: string, @Param('taskId') taskId: string, @Body() body: unknown) {
    return this.trackers.editTask(await this.access(req, true), parse(ID, id), parse(ID, taskId), parse(EDIT_TASK, body));
  }

  @Delete(':id/tasks/:taskId')
  @HttpCode(204)
  async deleteTask(@Req() req: Request, @Param('id') id: string, @Param('taskId') taskId: string) {
    await this.trackers.deleteTask(await this.access(req, true), parse(ID, id), parse(ID, taskId));
  }

  @Get(':id/days/:date')
  async dayDetail(@Req() req: Request, @Param('id') id: string, @Param('date') date: string, @Query() query: unknown) {
    return this.trackers.dayDetail(await this.access(req), parse(ID, id), parse(DAY, date), parse(DAY_QUERY, query));
  }

  @Put(':id/days/:date/tasks/:taskId')
  async setDayTaskStatus(@Req() req: Request, @Param('id') id: string, @Param('date') date: string, @Param('taskId') taskId: string, @Body() body: unknown) {
    return this.trackers.setDayTaskStatus(await this.access(req, true), parse(ID, id), parse(DAY, date), parse(ID, taskId), parse(DAY_TASK_STATUS, body).status);
  }

  @Put(':id/days/:date/visibility')
  async setDayVisibility(@Req() req: Request, @Param('id') id: string, @Param('date') date: string, @Body() body: unknown) {
    return this.trackers.setDayVisibility(await this.access(req, true), parse(ID, id), parse(DAY, date), parse(VISIBILITY_BODY, body).visibility);
  }

  @Put(':id/days/:date/complete-all')
  async completeAllDay(@Req() req: Request, @Param('id') id: string, @Param('date') date: string, @Body() body: unknown) {
    return this.trackers.completeAllDay(await this.access(req, true), parse(ID, id), parse(DAY, date), parse(CHECK_IN, body).complete);
  }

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
