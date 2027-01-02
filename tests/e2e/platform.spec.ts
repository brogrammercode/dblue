import { createHash, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import type { Pool as PoolType } from 'pg';
import { expect, test, type Browser } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const requireApi = createRequire(resolve('apps/api/package.json'));
const { Pool } = requireApi('pg') as { Pool: typeof PoolType };
const WEB = 'http://localhost:5173';
const ADMIN = 'http://localhost:5174';
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
let database: PoolType;

test.beforeAll(async () => {
  process.loadEnvFile('.env.local');
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (!['127.0.0.1', 'localhost'].includes(url.hostname) || url.pathname !== '/dblue') throw new Error('Expected local test database.');
  url.pathname = '/dblue_test';
  database = new Pool({ connectionString: url.toString() });
  await database.query("UPDATE platform.settings SET value=$1 WHERE key='APPROVED_ORIGINS'", [JSON.stringify([WEB, ADMIN])]);
});
test.afterAll(async () => await database?.end());

test('Google button opts into FedCM and sends the credential from each app', async ({ page }) => {
  const clientId = 'synthetic-web-client.apps.googleusercontent.com';
  const setupToken = 'test-only-setup-token-that-is-long-enough';
  await page.route('https://accounts.google.com/gsi/client', route => route.fulfill({
    contentType: 'application/javascript',
    body: `window.google = { accounts: { id: {
      initialize(options) { this.options = options; },
      renderButton(container, options) {
        const button = document.createElement('button');
        button.textContent = 'Continue as test account';
        button.dataset.fedcm = String(this.options.use_fedcm_for_button);
        button.dataset.nonce = this.options.nonce;
        button.dataset.width = String(options.width);
        button.onclick = () => this.options.callback({ credential: 'synthetic-google-credential' });
        container.append(button);
      }
    } } };`,
  }));
  await page.route('**/api/v1/bootstrap', route => {
    const setupAvailable = new URL(route.request().url()).origin === ADMIN;
    return route.fulfill({ json: { googleClientId: setupAvailable ? null : clientId, setupAvailable } });
  });
  await page.route('**/api/v1/auth/challenge', route => route.fulfill({ json: { nonce: 'test-nonce' } }));
  await page.route(/\/api\/v1\/(auth\/google|setup\/complete)$/, route => route.fulfill({ status: 400, json: {} }));

  for (const origin of [WEB, ADMIN]) {
    const setup = origin === ADMIN;
    await page.goto(origin + (setup ? '/manage/setup' : '/sign-in'));
    if (setup) {
      await page.getByLabel('Google client ID').fill(clientId);
      await page.getByLabel('Allowed origins, separated by commas').fill(ADMIN + ', ' + WEB);
      await page.getByLabel('One-time setup secret').fill(setupToken);
      await page.getByRole('button', { name: 'Continue to Google' }).click();
      await page.getByRole('button', { name: 'Change setup details' }).click();
      await expect(page.getByLabel('Google client ID')).toHaveValue(clientId);
      await expect(page.getByLabel('One-time setup secret')).toHaveValue('');
      await page.getByLabel('One-time setup secret').fill(setupToken);
      await page.getByRole('button', { name: 'Continue to Google' }).click();
    }

    const button = page.getByRole('button', { name: 'Continue as test account' });
    await expect(button).toHaveAttribute('data-fedcm', 'true');
    await expect(button).toHaveAttribute('data-nonce', 'test-nonce');
    await expect(button).toHaveAttribute('data-width', '240');
    const endpoint = origin + '/api/v1/' + (setup ? 'setup/complete' : 'auth/google');
    const [request] = await Promise.all([page.waitForRequest(endpoint), button.click()]);
    expect(request.postDataJSON()).toMatchObject({ credential: 'synthetic-google-credential' });
    if (setup) expect(request.postDataJSON()).toMatchObject({ clientId, origins: [ADMIN, WEB], setupToken });
  }
});

async function actor(browser: Browser, admin = false) {
  const name = 'Fixture ' + randomBytes(6).toString('hex');
  const email = name.replace(' ', '-').toLowerCase() + '@example.invalid';
  const { rows } = await database.query<{ id: string }>('INSERT INTO platform.accounts(email,display_name,is_admin) VALUES($1,$2,$3) RETURNING id', [email, name, admin]);
  const session = randomBytes(32).toString('hex');
  const csrf = randomBytes(32).toString('hex');
  await database.query("INSERT INTO platform.sessions(digest,account_id,csrf_digest,expires_at) VALUES($1,$2,$3,now()+interval '1 hour')", [digest(session), rows[0].id, digest(csrf)]);
  const { viewport, hasTouch } = test.info().project.use;
  const context = await browser.newContext({ baseURL: WEB, viewport, hasTouch });
  await context.addCookies([
    { name: 'dblue-local-session', value: session, url: WEB, httpOnly: true, sameSite: 'Lax' },
    { name: 'dblue-local-csrf', value: csrf, url: WEB, sameSite: 'Lax' },
  ]);
  return { context, page: await context.newPage(), email };
}

test('two users check in on the same date with separate heatmaps', async ({ browser }) => {
  const owner = await actor(browser);
  const member = await actor(browser);
  try {
    await owner.page.goto('/');
    await expect(owner.page.getByRole('heading', { name: 'All tools' })).toBeVisible();
    await owner.page.getByRole('link', { name: 'Consistency Tracker', exact: false }).last().click();
    await owner.page.getByRole('button', { name: 'New tracker' }).click();
    await owner.page.getByLabel('Tracker name').fill('Browser consistency');
    await owner.page.getByRole('button', { name: 'Create tracker' }).click();
    await expect(owner.page.getByRole('heading', { name: 'Browser consistency' })).toBeVisible();
    await expect(owner.page.getByRole('button', { name: 'Check in', exact: true })).toBeVisible();
    await expect(owner.page.getByRole('button', { name: 'Check in', exact: true })).toHaveCSS('background-color', 'rgb(8, 102, 93)');
    expect((await new AxeBuilder({ page: owner.page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([]);
    await owner.page.getByLabel('Admitted account email').fill(member.email);
    await owner.page.getByRole('button', { name: 'Add member' }).click();
    await expect(owner.page.getByText(member.email)).toBeVisible();
    const direct = owner.page.url();
    await member.page.goto(direct);
    await expect(member.page.getByRole('heading', { name: 'Your heatmap' })).toBeVisible();
    await expect(member.page.getByRole('button', { name: 'Check in', exact: true })).toBeVisible();
    const currentDay = member.page.getByRole('group', { name: /Daily check-ins/ }).locator('[aria-pressed="true"]');
    const selectedDate = await member.page.getByLabel('Selected date').inputValue();
    await currentDay.press('ArrowUp');
    await expect(member.page.getByLabel('Selected date')).not.toHaveValue(selectedDate);
    await currentDay.press('End');
    await expect(member.page.getByLabel('Selected date')).toHaveValue(selectedDate);
    let releaseCheckIn = () => {};
    const checkInGate = new Promise<void>(resolve => { releaseCheckIn = resolve; });
    await owner.page.route('**/check-ins/*', async route => {
      await checkInGate;
      await route.continue();
    }, { times: 1 });
    const checkIn = owner.page.getByRole('button', { name: 'Check in', exact: true });
    try {
      await checkIn.click();
      await expect(checkIn).toBeDisabled();
      await expect(checkIn.locator('[data-slot="spinner"]')).toBeVisible();
    } finally { releaseCheckIn(); }
    await expect(owner.page.getByRole('button', { name: 'Undo check-in' })).toBeVisible();
    let revisitFetches = 0;
    owner.page.on('request', request => { if (request.url().endsWith('/heatmap')) revisitFetches++; });
    await owner.page.getByRole('link', { name: 'All tools', exact: true }).click();
    await expect(owner.page.getByRole('heading', { name: 'All tools' })).toBeVisible();
    await owner.page.getByRole('navigation', { name: 'Open tools' }).getByRole('link', { name: 'Consistency Tracker' }).click();
    await expect(owner.page.getByRole('link', { name: 'Browser consistency' })).toBeVisible();
    await owner.page.getByRole('link', { name: 'Browser consistency' }).click();
    await expect(owner.page.getByRole('button', { name: 'Undo check-in' })).toBeVisible();
    expect(revisitFetches).toBe(0);
    await expect(member.page.getByRole('button', { name: 'Check in', exact: true })).toBeVisible();
    await member.page.getByRole('button', { name: 'Check in', exact: true }).click();
    await expect(member.page.getByRole('button', { name: 'Undo check-in' })).toBeVisible();
    await owner.page.getByRole('button', { name: 'Undo check-in' }).click();
    await expect(owner.page.getByRole('button', { name: 'Check in', exact: true })).toBeVisible();
    await member.page.reload();
    await expect(member.page.getByRole('button', { name: 'Undo check-in' })).toBeVisible();
    await owner.page.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(owner.page.getByText(member.email)).toHaveCount(0);
    await member.page.reload();
    await expect(member.page.getByRole('heading', { name: 'Tracker unavailable' })).toBeVisible();
  } finally {
    await owner.context.close();
    await member.context.close();
  }
});

test('admin can save and restore a setting while an ordinary member is denied', async ({ browser }) => {
  const admin = await actor(browser, true);
  const ordinary = await actor(browser);
  try {
    await ordinary.page.goto(ADMIN + '/manage/settings');
    await expect(ordinary.page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
    await admin.page.goto(ADMIN + '/manage/settings');
    await expect(admin.page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
    const setting = admin.page.getByLabel('Parallel requests');
    await expect(setting).toBeVisible();
    expect((await new AxeBuilder({ page: admin.page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([]);
    const trackerEnabled = admin.page.getByRole('checkbox', { name: 'Enable Consistency Tracker' });
    const wasEnabled = await trackerEnabled.isChecked();
    await trackerEnabled.press('Space');
    await expect(trackerEnabled).toBeChecked({ checked: !wasEnabled });
    await admin.page.getByRole('button', { name: 'Discard draft' }).click();
    await expect(trackerEnabled).toBeChecked({ checked: wasEnabled });
    const initial = await setting.inputValue();
    await setting.fill(initial === '3' ? '2' : '3');
    await setting.locator('xpath=ancestor::form').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(admin.page.getByText('Saved', { exact: false })).toBeVisible();
    await admin.page.getByRole('link', { name: 'Audit history' }).click();
    const audit = admin.page.getByRole('listitem').filter({ hasText: 'REQUEST_CONCURRENCY' }).first();
    await audit.getByRole('button', { name: 'Review restore' }).click();
    await admin.page.getByRole('button', { name: 'Restore setting' }).click();
    await expect(admin.page.getByRole('heading', { name: 'Restore previous setting' })).toHaveCount(0);
    await admin.page.getByRole('link', { name: 'Settings' }).click();
    await expect(admin.page.getByLabel('Parallel requests')).toHaveValue(initial);
  } finally {
    await admin.context.close();
    await ordinary.context.close();
  }
});

test('a stale revisit keeps visible data while the background response is delayed', async ({ browser }) => {
  const user = await actor(browser);
  let release = () => {};
  const gate = new Promise<void>(resolve => { release = resolve; });
  try {
    await user.page.route('**/api/v1/me/workspace', async route => {
      const response = await route.fetch();
      const policy = await response.json();
      await route.fulfill({ response, json: { ...policy, trackerStaleMs: 0 } });
    });
    await user.page.goto('/apps/consistency-tracker');
    await user.page.getByRole('button', { name: 'New tracker' }).click();
    await user.page.getByLabel('Tracker name').fill('Cached calendar');
    await user.page.getByRole('button', { name: 'Create tracker' }).click();
    await expect(user.page.getByRole('button', { name: 'Check in', exact: true })).toBeVisible();
    await user.page.getByRole('link', { name: 'All tools', exact: true }).click();
    await expect(user.page.getByRole('heading', { name: 'All tools' })).toBeVisible();
    await user.page.route('**/api/v1/trackers/*/heatmap', async route => { await gate; await route.continue(); });
    await user.page.getByRole('navigation', { name: 'Open tools' }).getByRole('link', { name: 'Consistency Tracker' }).click();
    await user.page.getByRole('link', { name: 'Cached calendar' }).click();
    const heatmap = user.page.getByRole('heading', { name: /Your heatmap/ });
    await expect(heatmap.getByRole('status')).toHaveText('Refreshing…');
    await expect(user.page.getByRole('button', { name: 'Check in', exact: true })).toBeVisible();
    await expect(user.page.getByRole('status', { name: 'Loading heatmap' })).toHaveCount(0);
    release();
    await expect(heatmap.getByRole('status')).toHaveCount(0);
  } finally {
    release();
    await user.context.close();
  }
});
