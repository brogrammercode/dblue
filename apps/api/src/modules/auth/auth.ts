import { Body, ConflictException, Controller, ForbiddenException, Get, HttpCode, HttpException, Injectable, Module, Patch, Post, Query, Req, Res, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { CodeChallengeMethod, OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import {
  type AuthErrorCode,
  LOCAL_SESSION_COOKIE, LOCAL_SESSION_CSRF_COOKIE, LOCAL_SIGN_IN_CHALLENGE_COOKIE,
  OAUTH_CALLBACK_PATH, SECRET_KEYS, SESSION_COOKIE, SESSION_CSRF_COOKIE, SIGN_IN_CHALLENGE_COOKIE, SIGN_IN_CHALLENGE_SECONDS,
} from '@dblue/constants';
import { Database, DatabaseModule } from '../../database/database';
import { cookies, parse } from '../../http';
import { SecretsService } from '../platform/secrets';
import { GOOGLE_ID, ORIGIN_LIST, SettingsService } from '../platform/settings';

const SETUP_START = z.strictObject({
  setupToken: z.string().min(32).max(256),
  clientId: GOOGLE_ID,
  clientSecret: z.string().trim().min(10).max(512),
  origins: ORIGIN_LIST,
});
const EMPTY_BODY = z.strictObject({});
const safeAvatarUrl = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith('https://') || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
};
const UPDATE_PROFILE = z.strictObject({
  name: z.string().trim().min(1).max(120).optional(),
  avatarUrl: z.union([z.string().trim().max(2048), z.null()]).optional()
    .refine(val => val === undefined || val === null || val === '' || safeAvatarUrl(val) !== null, {
      message: 'Enter a valid https:// avatar URL.',
    })
    .transform(val => (val === undefined ? undefined : val === null || val === '' ? null : safeAvatarUrl(val))),
}).refine(value => value.name !== undefined || value.avatarUrl !== undefined, 'Provide a name or avatar URL.');

export type Account = { id: string; email: string; display_name: string; is_admin: boolean; avatar_url: string | null };
type SessionRow = Account & { csrf_digest: string };
type OAuthAttemptRow = {
  state_digest: string;
  browser_digest: string;
  nonce_digest: string;
  code_verifier: string;
  mode: 'login' | 'setup';
  app_origin: string;
  redirect_uri: string;
  client_id: string;
  setup_origins: string[] | null;
  setup_token_digest: string | null;
  setup_client_secret: string | null;
};

export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const equal = (left: string, right: string) => timingSafeEqual(Buffer.from(digest(left)), Buffer.from(digest(right)));
const digestEqual = (raw: string, expectedDigest: string) =>
  expectedDigest.length === 64 && timingSafeEqual(Buffer.from(digest(raw)), Buffer.from(expectedDigest));
const token = () => randomBytes(32).toString('base64url');
const pkceChallenge = (verifier: string) => createHash('sha256').update(verifier).digest('base64url');
export const publicAccount = (account: Account) => ({
  id: account.id,
  email: account.email,
  name: account.display_name,
  admin: account.is_admin,
  avatarUrl: account.avatar_url ?? null,
});

@Injectable()
export class AuthService {
  constructor(
    private readonly db: Database,
    private readonly settings: SettingsService,
    private readonly secrets: SecretsService,
  ) {}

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

  private async oauthSecret() {
    const secret = (await this.secrets.read(SECRET_KEYS.GOOGLE_CLIENT_SECRET, true))?.trim();
    if (!secret) throw new ServiceUnavailableException('Google client secret is not configured in the database.');
    return secret;
  }

  private async setupToken() {
    return (await this.secrets.read(SECRET_KEYS.INITIAL_ADMIN_SETUP_TOKEN, true))?.trim() ?? null;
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
    return origin;
  }

  private async beginAttempt(
    request: Request,
    response: Response,
    params: {
      mode: 'login' | 'setup';
      appOrigin: string;
      clientId: string;
      setupOrigins: string[] | null;
      setupTokenDigest: string | null;
      setupClientSecret: string | null;
    },
  ) {
    const state = token();
    const nonce = token();
    const browserBinding = token();
    const codeVerifier = token();
    const redirectUri = params.appOrigin + OAUTH_CALLBACK_PATH;

    await this.db.query('DELETE FROM platform.oauth_attempts WHERE expires_at <= now()');
    await this.db.query(
      `INSERT INTO platform.oauth_attempts(
         state_digest, browser_digest, nonce_digest, code_verifier,
         mode, app_origin, redirect_uri, client_id, setup_origins, setup_token_digest, setup_client_secret, expires_at
       ) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,now()+$12::int*interval '1 second')`,
      [
        digest(state), digest(browserBinding), digest(nonce), codeVerifier,
        params.mode, params.appOrigin, redirectUri, params.clientId,
        params.setupOrigins ? JSON.stringify(params.setupOrigins) : null,
        params.setupTokenDigest, params.setupClientSecret, SIGN_IN_CHALLENGE_SECONDS,
      ],
    );

    response.cookie(this.cookieNames(request).challenge, browserBinding, {
      ...this.options(request),
      httpOnly: true,
      maxAge: SIGN_IN_CHALLENGE_SECONDS * 1000,
    });

    const oauth = new OAuth2Client({ clientId: params.clientId, redirectUri });
    const authorizationUrl = oauth.generateAuthUrl({
      response_type: 'code',
      scope: ['openid', 'email', 'profile'],
      state,
      nonce,
      code_challenge: pkceChallenge(codeVerifier),
      code_challenge_method: CodeChallengeMethod.S256,
      prompt: 'select_account',
    });
    return { authorizationUrl };
  }

  async startLogin(request: Request, response: Response) {
    const config = await this.settings.read(true);
    const origin = await this.requireOrigin(request, config.APPROVED_ORIGINS);
    await this.checkRate(request, 'sign-in');
    await this.oauthSecret();
    if (!config.GOOGLE_CLIENT_ID) throw new ServiceUnavailableException('Google sign-in is not configured yet.');
    return this.beginAttempt(request, response, {
      mode: 'login',
      appOrigin: origin,
      clientId: config.GOOGLE_CLIENT_ID,
      setupOrigins: null,
      setupTokenDigest: null,
      setupClientSecret: null,
    });
  }

  async startSetup(request: Request, response: Response, input: z.infer<typeof SETUP_START>) {
    const origin = await this.requireOrigin(request, input.origins);
    await this.checkRate(request, 'setup');
    const configured = await this.setupToken();
    if (!configured || !equal(configured, input.setupToken)) throw new ForbiddenException('Setup authorization was rejected.');
    const state = await this.db.query<{ completed: boolean }>('SELECT completed FROM platform.setup WHERE singleton');
    if (state.rows[0].completed) throw new ConflictException('Setup has already been completed.');
    return this.beginAttempt(request, response, {
      mode: 'setup',
      appOrigin: origin,
      clientId: input.clientId,
      setupOrigins: input.origins,
      setupTokenDigest: digest(input.setupToken),
      setupClientSecret: input.clientSecret,
    });
  }

  private async verifyCode(attempt: OAuthAttemptRow, code: string) {
    const secret = attempt.mode === 'setup' ? attempt.setup_client_secret : await this.oauthSecret();
    if (!secret) throw new UnauthorizedException('Google could not verify this sign-in.');
    const oauth = new OAuth2Client({
      clientId: attempt.client_id,
      clientSecret: secret,
      redirectUri: attempt.redirect_uri,
    });
    let payload;
    try {
      const { tokens } = await oauth.getToken({ code, codeVerifier: attempt.code_verifier });
      if (!tokens.id_token) throw new Error('Missing ID token.');
      payload = (await oauth.verifyIdToken({ idToken: tokens.id_token, audience: attempt.client_id })).getPayload();
    } catch {
      throw new UnauthorizedException('Google could not verify this sign-in.');
    }
    const tokenNonce = (payload as (typeof payload & { nonce?: string }))?.nonce;
    const issuerValid = payload?.iss === 'https://accounts.google.com' || payload?.iss === 'accounts.google.com';
    if (!issuerValid || !payload?.sub || !payload.email || !payload.email_verified || !tokenNonce || !digestEqual(tokenNonce, attempt.nonce_digest)) {
      throw new UnauthorizedException('Google could not verify this sign-in.');
    }
    const email = payload.email.toLowerCase();
    return {
      sub: payload.sub,
      email,
      name: (payload.name ?? email).slice(0, 120),
      avatarUrl: safeAvatarUrl(payload.picture),
      trustedEmail: email.endsWith('@gmail.com') || Boolean(payload.hd),
    };
  }

  async callback(request: Request, response: Response, query: { code?: unknown; state?: unknown; error?: unknown }): Promise<string> {
    const challengeName = this.cookieNames(request).challenge;
    const browserBinding = cookies(request)[challengeName];
    response.clearCookie(challengeName, { ...this.options(request), httpOnly: true });

    const fail = (code: AuthErrorCode) => '/sign-in?auth_error=' + code;
    const state = typeof query.state === 'string' && query.state.length >= 20 && query.state.length <= 200 ? query.state : null;
    if (!state) return fail('invalid_state');

    const { rows } = await this.db.query<OAuthAttemptRow>(
      `DELETE FROM platform.oauth_attempts
       WHERE state_digest=$1 AND expires_at > now()
       RETURNING state_digest, browser_digest, nonce_digest, code_verifier,
         mode, app_origin, redirect_uri, client_id, setup_origins, setup_token_digest, setup_client_secret`,
      [digest(state)],
    );
    const attempt = rows[0];
    if (!attempt) return fail('expired');
    if (!browserBinding || !digestEqual(browserBinding, attempt.browser_digest)) return fail('invalid_state');
    if (typeof query.error === 'string') return fail(query.error === 'access_denied' ? 'cancelled' : 'verification_failed');
    const code = typeof query.code === 'string' && query.code.length >= 1 && query.code.length <= 2048 ? query.code : null;
    if (!code) return fail('missing_code');

    try {
      await this.checkRate(request, attempt.mode === 'setup' ? 'setup' : 'sign-in');
      const config = await this.settings.read(true);
      const allowedOrigins = attempt.mode === 'setup' ? (attempt.setup_origins ?? []) : config.APPROVED_ORIGINS;
      if (!allowedOrigins.includes(attempt.app_origin)) return fail('origin_denied');
      if (attempt.redirect_uri !== attempt.app_origin + OAUTH_CALLBACK_PATH) return fail('origin_denied');

      const identity = await this.verifyCode(attempt, code);
      if (attempt.mode === 'setup') {
        const configured = await this.setupToken();
        if (!configured || !attempt.setup_token_digest || !attempt.setup_client_secret || !digestEqual(configured, attempt.setup_token_digest)) {
          return fail('setup_denied');
        }
        const account = await this.db.transaction(async client => {
          const setupState = await client.query<{ completed: boolean }>('SELECT completed FROM platform.setup WHERE singleton FOR UPDATE');
          if (setupState.rows[0].completed) throw new ConflictException('Setup has already been completed.');
          const created = await client.query<Account>(
            'INSERT INTO platform.accounts(google_sub,email,display_name,is_admin,avatar_url) VALUES($1,$2,$3,true,$4) RETURNING id,email,display_name,is_admin,avatar_url',
            [identity.sub, identity.email, identity.name, identity.avatarUrl],
          );
          await client.query("UPDATE platform.settings SET value=$1 WHERE key='GOOGLE_CLIENT_ID'", [JSON.stringify(attempt.client_id)]);
          await client.query("UPDATE platform.settings SET value=$1 WHERE key='APPROVED_ORIGINS'", [JSON.stringify(allowedOrigins)]);
          await client.query(
            `INSERT INTO platform.secrets(key, value, revision, updated_at)
             VALUES($1, $2, 1, now())
             ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value, revision=platform.secrets.revision+1, updated_at=now()`,
            [SECRET_KEYS.GOOGLE_CLIENT_SECRET, attempt.setup_client_secret],
          );
          await client.query('DELETE FROM platform.secrets WHERE key=$1', [SECRET_KEYS.INITIAL_ADMIN_SETUP_TOKEN]);
          await client.query('UPDATE platform.setup SET completed=true WHERE singleton');
          await client.query("INSERT INTO platform.audit(actor_id,action,target,details) VALUES($1,'setup.complete','platform','{}')", [created.rows[0].id]);
          return created.rows[0];
        });
        this.settings.invalidate();
        this.secrets.invalidate();
        await this.issue(request, response, account);
        return '/manage/settings';
      }

      const account = await this.db.transaction(async client => {
        const found = await client.query<Account & { google_sub: string | null }>(
          'SELECT id,email,display_name,is_admin,avatar_url,google_sub FROM platform.accounts WHERE enabled AND (google_sub=$1 OR ($3 AND google_sub IS NULL AND email=$2)) FOR UPDATE',
          [identity.sub, identity.email, identity.trustedEmail],
        );
        const row = found.rows[0];
        if (!row) throw new ForbiddenException('This account has not been admitted.');
        if (row.google_sub === null) {
          const nextAvatar = identity.avatarUrl ?? row.avatar_url;
          await client.query(
            'UPDATE platform.accounts SET google_sub=$1,display_name=$2,avatar_url=$3 WHERE id=$4',
            [identity.sub, identity.name, nextAvatar, row.id],
          );
          return { ...row, display_name: identity.name, avatar_url: nextAvatar };
        }
        if (!row.avatar_url && identity.avatarUrl) {
          await client.query('UPDATE platform.accounts SET avatar_url=$1 WHERE id=$2', [identity.avatarUrl, row.id]);
          return { ...row, avatar_url: identity.avatarUrl };
        }
        return row;
      });
      await this.issue(request, response, account);
      return '/';
    } catch (error) {
      if (error instanceof ConflictException) return fail('setup_complete');
      if (error instanceof ForbiddenException) return fail(attempt.mode === 'setup' ? 'setup_denied' : 'not_admitted');
      if (error instanceof UnauthorizedException) return fail('verification_failed');
      return fail('unavailable');
    }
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
      SELECT a.id,a.email,a.display_name,a.is_admin,a.avatar_url,s.csrf_digest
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

  async updateProfile(account: Account, input: { name?: string; avatarUrl?: string | null }) {
    const nextName = input.name ?? account.display_name;
    const nextAvatar = input.avatarUrl !== undefined ? input.avatarUrl : account.avatar_url;
    const { rows } = await this.db.query<Account>(
      'UPDATE platform.accounts SET display_name=$2, avatar_url=$3 WHERE id=$1 RETURNING id,email,display_name,is_admin,avatar_url',
      [account.id, nextName, nextAvatar],
    );
    return publicAccount(rows[0]);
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

  @Post('setup/start')
  @HttpCode(200)
  startSetup(@Req() request: Request, @Res({ passthrough: true }) response: Response, @Body() body: unknown) {
    return this.auth.startSetup(request, response, parse(SETUP_START, body));
  }

  @Post('auth/google/start')
  @HttpCode(200)
  startLogin(@Req() request: Request, @Res({ passthrough: true }) response: Response, @Body() body: unknown) {
    parse(EMPTY_BODY, body ?? {});
    return this.auth.startLogin(request, response);
  }

  @Get('auth/google/callback')
  async callback(
    @Req() request: Request,
    @Res() response: Response,
    @Query('code') code: unknown,
    @Query('state') state: unknown,
    @Query('error') error: unknown,
  ) {
    const target = await this.auth.callback(request, response, { code, state, error });
    response.redirect(303, target);
  }

  @Get('me')
  async me(@Req() request: Request) {
    return publicAccount(await this.auth.require(request));
  }

  @Patch('me')
  async updateMe(@Req() request: Request, @Body() body: unknown) {
    const account = await this.auth.require(request, { write: true });
    return this.auth.updateProfile(account, parse(UPDATE_PROFILE, body));
  }

  @Post('auth/logout')
  @HttpCode(204)
  logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return this.auth.logout(request, response);
  }
}

@Module({ imports: [DatabaseModule], controllers: [AuthController], providers: [AuthService, SettingsService, SecretsService], exports: [AuthService, SettingsService, SecretsService] })
export class AuthModule {}
