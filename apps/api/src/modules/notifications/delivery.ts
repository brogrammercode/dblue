import { Body, Controller, Get, HttpCode, Injectable, Module, Post, Put, Delete, Param, Req, UnauthorizedException } from '@nestjs/common';
import { SECRET_KEYS, SETTING_KEYS as K } from '@dblue/constants';
import { timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Request } from 'express';
import { cert, deleteApp, initializeApp, type App } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { createTransport } from 'nodemailer';
import { z } from 'zod';
import { Database, DatabaseModule } from '../../database/database';
import { parse } from '../../http';
import { AuthModule, AuthService } from '../auth/auth';
import { SecretsService } from '../platform/secrets';
import { FIREBASE_WEB_CONFIG, SettingsService } from '../platform/settings';
import { ScheduledJobRunner, ScheduledJobsModule } from '../scheduled-jobs/scheduled-jobs';

const PREFS = z.strictObject({ email: z.boolean(), push: z.boolean() });
const DEVICE = z.strictObject({ token: z.string().regex(/^[\w:-]{20,4096}$/) });
const ID = z.uuid();
const OCCURRENCE = z.strictObject({ scheduledAt: z.iso.datetime() });
const CREDENTIAL = z.object({ project_id: z.string(), client_email: z.email(), private_key: z.string() });
const TITLE = 'Dblue update';
const BODY = 'Open your Inbox to view the update.';
const SMTP_TIMEOUT_MS = 7000;

type Destination = {
  id: string; channel: 'email' | 'push'; destination_id: string; address: string;
};
type SendStatus = 'accepted' | 'retry' | 'rejected' | 'ambiguous';

export function notificationHtml(template: string, origin: string) {
  const url = new URL('/inbox', origin).href.replace(/[&"'<>]/g, value =>
    ({ '&': '&amp;', '"': '&quot;', "'": '&#39;', '<': '&lt;', '>': '&gt;' })[value]!);
  return template.replace('{{INBOX_URL}}', url);
}

@Injectable()
export class NotificationDelivery {
  constructor(private readonly db: Database, private readonly settings: SettingsService, private readonly secrets: SecretsService) {}

  private async candidates(settings: Awaited<ReturnType<SettingsService['read']>>, email: boolean, push: boolean, target?: Destination) {
    return (await this.db.query<Destination>(`
      WITH eligible AS (
        SELECT e.id,e.recipient_id,e.event_key,e.created_at,a.email,a.google_sub,p.email AS email_on,p.push AS push_on
        FROM notifications.outbox_events e
        JOIN platform.accounts a ON a.id=e.recipient_id AND a.enabled
        JOIN notifications.preferences p ON p.account_id=a.id
        WHERE e.created_at >= now()-$3::int*interval '1 hour'
          AND ($11::boolean OR e.event_key='TRACKER_ACCESS_REMOVED')
          AND NOT EXISTS (
            SELECT 1 FROM notifications.outbox_events newer
            WHERE newer.tracker_id=e.tracker_id AND newer.recipient_id=e.recipient_id
              AND (newer.created_at,newer.id)>(e.created_at,e.id)
              AND CASE WHEN e.event_key IN ('TRACKER_ACCESS_GRANTED','TRACKER_ACCESS_REMOVED')
                THEN newer.event_key IN ('TRACKER_ACCESS_GRANTED','TRACKER_ACCESS_REMOVED')
                WHEN e.event_key IN ('TRACKER_ARCHIVED','TRACKER_RESTORED')
                THEN newer.event_key IN ('TRACKER_ARCHIVED','TRACKER_RESTORED') ELSE false END
          )
          AND CASE e.event_key
            WHEN 'TRACKER_ACCESS_GRANTED' THEN EXISTS (
              SELECT 1 FROM consistency.memberships m WHERE m.tracker_id=e.tracker_id AND m.account_id=e.recipient_id AND m.active
            ) AND NOT EXISTS (
              SELECT 1 FROM notifications.outbox_events n WHERE n.tracker_id=e.tracker_id AND n.recipient_id=e.recipient_id
                AND n.event_key='TRACKER_ACCESS_REMOVED' AND n.created_at>e.created_at
            )
            WHEN 'TRACKER_ACCESS_REMOVED' THEN NOT EXISTS (
              SELECT 1 FROM consistency.memberships m WHERE m.tracker_id=e.tracker_id AND m.account_id=e.recipient_id AND m.active
            )
            WHEN 'TRACKER_ARCHIVED' THEN EXISTS (
              SELECT 1 FROM consistency.memberships m JOIN consistency.trackers t ON t.id=m.tracker_id
              WHERE t.id=e.tracker_id AND t.archived AND m.account_id=e.recipient_id AND m.active
            )
            WHEN 'TRACKER_RESTORED' THEN EXISTS (
              SELECT 1 FROM consistency.memberships m JOIN consistency.trackers t ON t.id=m.tracker_id
              WHERE t.id=e.tracker_id AND NOT t.archived AND m.account_id=e.recipient_id AND m.active
            )
            ELSE $6::boolean AND EXISTS (
              SELECT 1 FROM chat.messages msg
              JOIN chat.conversations c ON c.id=msg.conversation_id
              JOIN consistency.memberships recipient ON recipient.tracker_id=c.tracker_id AND recipient.account_id=e.recipient_id AND recipient.active
              JOIN consistency.memberships sender ON sender.tracker_id=c.tracker_id AND sender.account_id=msg.sender_id AND sender.active
              JOIN platform.accounts author ON author.id=sender.account_id AND author.enabled
              LEFT JOIN chat.read_cursors r ON r.conversation_id=c.id AND r.member_id=e.recipient_id
              WHERE msg.id=e.source_id AND msg.sequence>COALESCE(r.sequence,0)
            )
          END
      ), destinations AS (
        SELECT e.id,'email'::text AS channel,e.recipient_id AS destination_id,e.email AS address,e.created_at
        FROM eligible e WHERE $1 AND e.email_on AND e.google_sub IS NOT NULL
          AND e.event_key IN ('TRACKER_ACCESS_GRANTED','TRACKER_ACCESS_REMOVED')
        UNION ALL
        SELECT e.id,'push',d.installation_id,d.token,e.created_at
        FROM eligible e JOIN notifications.push_devices d ON d.account_id=e.recipient_id WHERE $2 AND e.push_on
      )
      SELECT d.id,d.channel,d.destination_id,d.address
      FROM destinations d LEFT JOIN notifications.deliveries s
        ON s.event_id=d.id AND s.channel=d.channel AND s.destination_id=d.destination_id
      WHERE (s.event_id IS NULL OR (s.status='retry' AND s.attempts<$4))
        AND ($7::uuid IS NULL OR (d.id=$7 AND d.channel=$8 AND d.destination_id=$9 AND d.address=$10))
      ORDER BY d.created_at,d.id,d.destination_id LIMIT $5`,
    [email, push, settings[K.NOTIFY_EVENT_TTL_HOURS], settings[K.NOTIFY_RETRY_LIMIT],
      settings[K.NOTIFY_BATCH_SIZE], Boolean(settings[K.CHAT_ENABLED] && settings[K.TRACKER_ENABLED]),
      target?.id ?? null, target?.channel ?? null, target?.destination_id ?? null, target?.address ?? null,
      settings[K.TRACKER_ENABLED] === true])).rows;
  }

  async run(signal: AbortSignal) {
    const settings = await this.settings.read(true);
    const origin = settings[K.NOTIFY_WEB_ORIGIN];
    if (!origin || !settings[K.APPROVED_ORIGINS]?.includes(origin)) return;
    const mailPassword = settings[K.NOTIFY_EMAIL_ENABLED] && await this.secrets.read(SECRET_KEYS.NOTIFY_GMAIL_PASSWORD, true);
    const mailAddress = settings[K.NOTIFY_GMAIL_ADDRESS];
    const rawFirebase = settings[K.NOTIFY_PUSH_ENABLED] && await this.secrets.read(SECRET_KEYS.NOTIFY_FIREBASE_CREDENTIAL, true);
    const pushConfig = settings[K.NOTIFY_FIREBASE_CONFIG];
    const firebase = rawFirebase && pushConfig ? CREDENTIAL.parse(JSON.parse(rawFirebase)) : null;
    const projectId = pushConfig ? FIREBASE_WEB_CONFIG.parse(JSON.parse(pushConfig)).projectId : null;
    const smtp = mailAddress && mailPassword ? createTransport({
      host: 'smtp.gmail.com', port: 465, secure: true,
      auth: { user: mailAddress, pass: mailPassword.replaceAll(' ', '') },
      connectionTimeout: SMTP_TIMEOUT_MS, greetingTimeout: SMTP_TIMEOUT_MS, socketTimeout: SMTP_TIMEOUT_MS,
      disableFileAccess: true, disableUrlAccess: true,
    }) : null;
    const template = smtp ? await readFile(join(__dirname, 'templates/update.html'), 'utf8') : '';
    let app: App | undefined;
    if (firebase && projectId === firebase.project_id) {
      app = initializeApp({ credential: cert({
        projectId: firebase.project_id, clientEmail: firebase.client_email, privateKey: firebase.private_key,
      }), projectId }, 'dblue-notifications');
    }
    try {
      if (!smtp && !app) return;
      await this.db.query(`
        UPDATE notifications.deliveries SET status=CASE WHEN channel='email' THEN 'ambiguous' ELSE 'retry' END
        WHERE status='sending' AND updated_at<now()-interval '2 minutes'`);
      const destinations = await this.candidates(settings, Boolean(smtp), Boolean(app));
      for (const item of destinations) {
        if (signal.aborted) break;
        const latest = await this.settings.read(true);
        if (latest[K.NOTIFY_WEB_ORIGIN] !== origin || !latest[K.APPROVED_ORIGINS].includes(origin)) break;
        const [current] = await this.candidates(latest, Boolean(smtp && latest[K.NOTIFY_EMAIL_ENABLED]), Boolean(app && latest[K.NOTIFY_PUSH_ENABLED]), item);
        if (!current) continue;
        const identity = [current.id, current.channel, current.destination_id];
        const claimed = await this.db.query<{ attempts: number }>(`
          INSERT INTO notifications.deliveries(event_id,channel,destination_id,status,attempts)
          VALUES($1,$2,$3,'sending',1)
          ON CONFLICT(event_id,channel,destination_id) DO UPDATE
            SET status='sending',attempts=notifications.deliveries.attempts+1,updated_at=clock_timestamp()
          WHERE notifications.deliveries.status='retry' AND notifications.deliveries.attempts<$4
          RETURNING attempts`, [...identity, settings[K.NOTIFY_RETRY_LIMIT]]);
        if (!claimed.rowCount) continue;
        let status: SendStatus = 'accepted';
        try {
          if (current.channel === 'email' && smtp) {
            await smtp.sendMail({ from: mailAddress, to: current.address, subject: TITLE, html: notificationHtml(template, origin) });
          } else if (app) {
            await getMessaging(app).send({
              token: current.address,
              data: { title: TITLE, body: BODY, path: '/inbox', tag: 'dblue-inbox' },
              webpush: { headers: { TTL: '3600', Topic: 'dblue-inbox' } },
            });
          }
        } catch (error) {
          const code = (error as { code?: unknown }).code;
          if (current.channel === 'push' && code === 'messaging/registration-token-not-registered') {
            await this.db.query('DELETE FROM notifications.push_devices WHERE installation_id=$1 AND token=$2', [current.destination_id, current.address]);
            status = 'rejected';
          } else {
            status = current.channel === 'email' ? 'ambiguous' : 'retry';
          }
        }
        await this.db.query(`
          UPDATE notifications.deliveries SET status=$4,updated_at=clock_timestamp()
          WHERE event_id=$1 AND channel=$2 AND destination_id=$3 AND status='sending' AND attempts=$5`,
        [...identity, status, claimed.rows[0].attempts]);
      }
    } finally {
      smtp?.close();
      if (app) await deleteApp(app);
    }
  }
}

@Controller('inbox')
class DeliverySettingsController {
  constructor(private readonly db: Database, private readonly settings: SettingsService, private readonly auth: AuthService) {}

  @Get('preferences')
  async preferences(@Req() request: Request) {
    const account = await this.auth.require(request);
    const { rows } = await this.db.query<z.infer<typeof PREFS>>('SELECT email,push FROM notifications.preferences WHERE account_id=$1', [account.id]);
    const policy = await this.settings.read();
    const publicConfig = policy[K.NOTIFY_FIREBASE_CONFIG];
    const vapidKey = policy[K.NOTIFY_FIREBASE_VAPID];
    return {
      ...(rows[0] ?? { email: false, push: false }),
      emailAvailable: policy[K.NOTIFY_EMAIL_ENABLED] === true,
      pushConfig: policy[K.NOTIFY_PUSH_ENABLED] && publicConfig && vapidKey
        ? { ...FIREBASE_WEB_CONFIG.parse(JSON.parse(publicConfig)), vapidKey } : null,
    };
  }

  @Put('preferences')
  async update(@Req() request: Request, @Body() input: unknown) {
    const account = await this.auth.require(request, { write: true });
    const choice = parse(PREFS, input);
    await this.db.transaction(async client => {
      await client.query(`INSERT INTO notifications.preferences(account_id,email,push) VALUES($1,$2,$3)
        ON CONFLICT(account_id) DO UPDATE SET email=EXCLUDED.email,push=EXCLUDED.push`, [account.id, choice.email, choice.push]);
      if (!choice.push) await client.query('DELETE FROM notifications.push_devices WHERE account_id=$1', [account.id]);
    });
    return choice;
  }

  @Put('devices/:id')
  async register(@Req() request: Request, @Param('id') inputId: string, @Body() input: unknown) {
    const account = await this.auth.require(request, { write: true });
    const id = parse(ID, inputId);
    const { token } = parse(DEVICE, input);
    await this.db.transaction(async client => {
      const optIn = await client.query('SELECT 1 FROM notifications.preferences WHERE account_id=$1 AND push FOR UPDATE', [account.id]);
      if (!optIn.rowCount) throw new UnauthorizedException('Enable push notifications before registering this browser.');
      await client.query(`INSERT INTO notifications.push_devices(installation_id,account_id,token) VALUES($1,$2,$3)
        ON CONFLICT(installation_id) DO UPDATE SET account_id=EXCLUDED.account_id,token=EXCLUDED.token,updated_at=clock_timestamp()`,
      [id, account.id, token]);
    });
    return { updated: true };
  }

  @Delete('devices/:id')
  @HttpCode(204)
  async remove(@Req() request: Request, @Param('id') id: string) {
    const account = await this.auth.require(request, { write: true });
    await this.db.query('DELETE FROM notifications.push_devices WHERE account_id=$1 AND installation_id=$2', [account.id, parse(ID, id)]);
  }
}

@Controller('internal/scheduled-jobs')
class ScheduledTriggerController {
  constructor(private readonly secrets: SecretsService, private readonly runner: ScheduledJobRunner, private readonly delivery: NotificationDelivery) {}

  @Post('trigger')
  @HttpCode(200)
  async trigger(@Req() request: Request, @Body() input: unknown) {
    const configured = await this.secrets.read(SECRET_KEYS.SCHEDULED_JOBS_TRIGGER_SECRET, true);
    const authorization = Buffer.from(request.get('authorization') ?? '');
    const expected = Buffer.from('Bearer ' + (configured ?? ''));
    if (!configured || authorization.length !== expected.length || !timingSafeEqual(authorization, expected)) {
      throw new UnauthorizedException('Scheduler credentials required.');
    }
    const occurrence = parse(OCCURRENCE, input);
    return this.runner.run({ scheduledAt: new Date(occurrence.scheduledAt) }, [
      { key: 'DELIVER_NOTIFICATIONS', execute: ({ signal }) => this.delivery.run(signal) },
    ]);
  }
}

@Controller('admin/scheduled-jobs')
class JobStatusController {
  constructor(private readonly auth: AuthService, private readonly settings: SettingsService, private readonly db: Database) {}

  @Get('status')
  async status(@Req() request: Request) {
    await this.auth.require(request, { admin: true });
    const policy = await this.settings.read(true);
    const [recent, deliveries] = await Promise.all([
      this.db.query(
        `SELECT run_date::text AS date,status,started_at AS "startedAt",completed_at AS "completedAt"
         FROM platform.scheduled_job_runs ORDER BY run_date DESC LIMIT 1`,
      ),
      this.db.query(
        `SELECT channel,status,count(*)::int AS count FROM notifications.deliveries GROUP BY channel,status ORDER BY channel,status`,
      ),
    ]);
    return {
      enabled: policy[K.SCHEDULED_JOBS_ENABLED],
      requestedTime: policy[K.SCHEDULED_JOBS_TIME],
      timeZone: policy[K.SCHEDULED_JOBS_TIME_ZONE],
      lastRun: recent.rows[0] ?? null,
      deliveries: deliveries.rows,
    };
  }
}

@Module({
  imports: [AuthModule, DatabaseModule, ScheduledJobsModule],
  controllers: [DeliverySettingsController, ScheduledTriggerController, JobStatusController],
  providers: [NotificationDelivery],
})
export class NotificationDeliveryModule {}
