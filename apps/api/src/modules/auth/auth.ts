import { Body, ConflictException, Controller, ForbiddenException, Get, HttpCode, HttpException, Injectable, Module, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import {
  LOCAL_SESSION_COOKIE, LOCAL_SESSION_CSRF_COOKIE, LOCAL_SIGN_IN_CHALLENGE_COOKIE,
  SESSION_COOKIE, SESSION_CSRF_COOKIE, SIGN_IN_CHALLENGE_COOKIE, SIGN_IN_CHALLENGE_SECONDS,
} from '@dblue/constants';
import { Database, DatabaseModule } from '../../database/database';
import { cookies, parse } from '../../http';
import { GOOGLE_ID, ORIGIN_LIST, SettingsService } from '../platform/settings';

const CREDENTIAL = z.string().min(40).max(6000);
const BOOTSTRAP = z.strictObject({
  credential: CREDENTIAL, setupToken: z.string().min(32).max(256), clientId: GOOGLE_ID, origins: ORIGIN_LIST,
});
const LOGIN = z.strictObject({ credential: CREDENTIAL });

export type Account = { id: string; email: string; display_name: string; is_admin: boolean };
type SessionRow = Account & { csrf_digest: string };
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const equal = (left: string, right: string) => timingSafeEqual(Buffer.from(digest(left)), Buffer.from(digest(right)));
const token = () => randomBytes(32).toString('base64url');
export const publicAccount = (account: Account) => ({ id: account.id, email: account.email, name: account.display_name, admin: account.is_admin });

@Injectable()
export class AuthService {
  private readonly google = new OAuth2Client();

  constructor(private readonly db: Database, private readonly settings: SettingsService) {}

  private secure(request: Request) {
    return process.env.NODE_ENV === 'production' || request.secure;
  }

  private cookieNames(request: Request) {
    return this.secure(request)
      ? { session: SESSION_COOKIE, csrf: SESSION_CSRF_COOKIE, challenge: SIGN_IN_CHALLENGE_COOKIE }
      : { session: LOCAL_SESSION_COOKIE, csrf: LOCAL_SESSION_CSRF_COOKIE, challenge: LOCAL_SIGN_IN_CHALLENGE_COOKIE };
  }

  private options(request: Request) {
    return { secure: this.secure(request), sameSite: 'lax' as const, path: '/' };
  }

  async checkRate(request: Request, action: string) {
    const { AUTH_RATE_LIMIT: limit } = await this.settings.read(true);
    const scope = action + ':' + digest(request.ip ?? 'unknown');
    const { rows } = await this.db.query<{ hits: number }>(
      "INSERT INTO platform.rate_limits(scope,bucket,hits) VALUES($1,date_trunc('minute',now()),1) ON CONFLICT(scope,bucket) DO UPDATE SET hits=platform.rate_limits.hits+1 RETURNING hits",
      [scope],
    );
    if (rows[0].hits > limit) throw new HttpException('Try again in a minute.', 429);
  }

  async requireOrigin(request: Request, allowed?: string[]) {
    const origin = request.get('origin');
    if (!origin || !(allowed ?? (await this.settings.read(true)).APPROVED_ORIGINS).includes(origin)) {
      throw new ForbiddenException('This browser origin is not approved.');
    }
  }

  challenge(request: Request, response: Response) {
    const nonce = token();
    response.cookie(this.cookieNames(request).challenge, nonce, { ...this.options(request), httpOnly: true, maxAge: SIGN_IN_CHALLENGE_SECONDS * 1000 });
    return { nonce };
  }

  private async identity(request: Request, response: Response, credential: string, audience: string) {
    const name = this.cookieNames(request).challenge;
    const nonce = cookies(request)[name];
    response.clearCookie(name, { ...this.options(request), httpOnly: true });
    if (!nonce || !audience) throw new UnauthorizedException('Start Google sign-in again.');
    let payload;
    try {
      payload = (await this.google.verifyIdToken({ idToken: credential, audience })).getPayload();
    } catch {
      throw new UnauthorizedException('Google could not verify this sign-in.');
    }
    const tokenNonce = (payload as (typeof payload & { nonce?: string }))?.nonce;
    if (!payload?.sub || !payload.email || !payload.email_verified || !tokenNonce || !equal(nonce, tokenNonce)) {
      throw new UnauthorizedException('Google could not verify this sign-in.');
    }
    const email = payload.email.toLowerCase();
    return { sub: payload.sub, email, name: (payload.name ?? email).slice(0, 120), trustedEmail: email.endsWith('@gmail.com') || Boolean(payload.hd) };
  }

  async setup(request: Request, response: Response, input: z.infer<typeof BOOTSTRAP>) {
    await this.requireOrigin(request, input.origins);
    await this.checkRate(request, 'setup');
    const configured = process.env.INITIAL_ADMIN_SETUP_TOKEN;
    if (!configured || !equal(configured, input.setupToken)) throw new ForbiddenException('Setup authorization was rejected.');
    const identity = await this.identity(request, response, input.credential, input.clientId);
    const account = await this.db.transaction(async client => {
      const state = await client.query<{ completed: boolean }>('SELECT completed FROM platform.setup WHERE singleton FOR UPDATE');
      if (state.rows[0].completed) throw new ConflictException('Setup has already been completed.');
      const { rows } = await client.query<Account>(
        'INSERT INTO platform.accounts(google_sub,email,display_name,is_admin) VALUES($1,$2,$3,true) RETURNING id,email,display_name,is_admin',
        [identity.sub, identity.email, identity.name],
      );
      await client.query("UPDATE platform.settings SET value=$1 WHERE key='GOOGLE_CLIENT_ID'", [JSON.stringify(input.clientId)]);
      await client.query("UPDATE platform.settings SET value=$1 WHERE key='APPROVED_ORIGINS'", [JSON.stringify(input.origins)]);
      await client.query('UPDATE platform.setup SET completed=true WHERE singleton');
      await client.query("INSERT INTO platform.audit(actor_id,action,target,details) VALUES($1,'setup.complete','platform','{}')", [rows[0].id]);
      return rows[0];
    });
    this.settings.invalidate();
    return this.issue(request, response, account);
  }

  async login(request: Request, response: Response, credential: string) {
    const config = await this.settings.read(true);
    await this.requireOrigin(request, config.APPROVED_ORIGINS);
    await this.checkRate(request, 'sign-in');
    const identity = await this.identity(request, response, credential, config.GOOGLE_CLIENT_ID);
    const account = await this.db.transaction(async client => {
      const { rows } = await client.query<Account & { google_sub: string | null }>(
        'SELECT id,email,display_name,is_admin,google_sub FROM platform.accounts WHERE enabled AND (google_sub=$1 OR ($3 AND google_sub IS NULL AND email=$2)) FOR UPDATE',
        [identity.sub, identity.email, identity.trustedEmail],
      );
      const account = rows[0];
      if (!account) throw new ForbiddenException('This account has not been admitted.');
      if (account.google_sub === null) await client.query('UPDATE platform.accounts SET google_sub=$1,display_name=$2 WHERE id=$3', [identity.sub, identity.name, account.id]);
      return { ...account, display_name: account.google_sub ? account.display_name : identity.name };
    });
    return this.issue(request, response, account);
  }

  private async issue(request: Request, response: Response, account: Account) {
    const names = this.cookieNames(request);
    const current = cookies(request)[names.session];
    if (current) await this.db.query('DELETE FROM platform.sessions WHERE digest=$1', [digest(current)]);
    const session = token();
    const csrf = token();
    const { SESSION_MAX_HOURS } = await this.settings.read(true);
    await this.db.query('INSERT INTO platform.sessions(digest,account_id,csrf_digest,expires_at) VALUES($1,$2,$3,now()+$4::int*interval \'1 hour\')',
      [digest(session), account.id, digest(csrf), SESSION_MAX_HOURS]);
    const options = { ...this.options(request), maxAge: SESSION_MAX_HOURS * 3600000 };
    response.cookie(names.session, session, { ...options, httpOnly: true });
    response.cookie(names.csrf, csrf, options);
    return publicAccount(account);
  }

  async require(request: Request, options: { write?: boolean; admin?: boolean } = {}): Promise<Account> {
    const session = cookies(request)[this.cookieNames(request).session];
    if (!session) throw new UnauthorizedException('Sign in to continue.');
    const config = await this.settings.read(options.write || options.admin);
    const { rows } = await this.db.query<SessionRow>(`
      SELECT a.id,a.email,a.display_name,a.is_admin,s.csrf_digest
      FROM platform.sessions s JOIN platform.accounts a ON a.id=s.account_id
      WHERE s.digest=$1 AND s.expires_at>now() AND s.last_seen_at>now()-$2::int*interval '1 minute' AND a.enabled
    `, [digest(session), config.SESSION_IDLE_MINUTES]);
    const user = rows[0];
    if (!user) throw new UnauthorizedException('Your session ended. Sign in again.');
    if (options.admin && !user.is_admin) throw new ForbiddenException('This action requires an administrator.');
    if (options.write) {
      await this.requireOrigin(request, config.APPROVED_ORIGINS);
      const csrf = request.get('x-csrf-token');
      if (!csrf || !equal(digest(csrf), user.csrf_digest)) throw new ForbiddenException('The request could not be verified.');
    }
    await this.db.query("UPDATE platform.sessions SET last_seen_at=now() WHERE digest=$1 AND last_seen_at<now()-interval '1 minute'", [digest(session)]);
    return user;
  }

  async logout(request: Request, response: Response) {
    await this.require(request, { write: true });
    const names = this.cookieNames(request);
    await this.db.query('DELETE FROM platform.sessions WHERE digest=$1', [digest(cookies(request)[names.session])]);
    response.clearCookie(names.session, { ...this.options(request), httpOnly: true });
    response.clearCookie(names.csrf, this.options(request));
  }
}

@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly db: Database, private readonly settings: SettingsService) {}

  @Get('bootstrap')
  @ApiOperation({ summary: 'Public sign-in configuration' })
  async bootstrap() {
    const status = await this.db.query<{ completed: boolean }>('SELECT completed FROM platform.setup WHERE singleton');
    return { googleClientId: (await this.settings.read()).GOOGLE_CLIENT_ID, setupAvailable: !status.rows[0].completed };
  }

  @Get('auth/challenge')
  challenge(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return this.auth.challenge(request, response);
  }

  @Post('setup/complete')
  setup(@Req() request: Request, @Res({ passthrough: true }) response: Response, @Body() body: unknown) {
    return this.auth.setup(request, response, parse(BOOTSTRAP, body));
  }

  @Post('auth/google')
  @HttpCode(200)
  login(@Req() request: Request, @Res({ passthrough: true }) response: Response, @Body() body: unknown) {
    return this.auth.login(request, response, parse(LOGIN, body).credential);
  }

  @Get('me')
  async me(@Req() request: Request) {
    return publicAccount(await this.auth.require(request));
  }

  @Post('auth/logout')
  @HttpCode(204)
  logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return this.auth.logout(request, response);
  }
}

@Module({ imports: [DatabaseModule], controllers: [AuthController], providers: [AuthService, SettingsService], exports: [AuthService, SettingsService] })
export class AuthModule {}
