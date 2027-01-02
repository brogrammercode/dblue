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

test('shared auth uses one Admin route, exact button styles, and server OIDC redirects', async ({ page }) => {
  const clientId = 'synthetic-web-client.apps.googleusercontent.com';
  const clientSecret = 'synthetic-client-secret-value';
  const setupToken = 'test-only-setup-token-that-is-long-enough';
  const authUrl = 'https://accounts.google.com/o/oauth2/v2/auth?state=synthetic-state';
  let workspaceConfigured = false;
  let bootstrapUnavailable = true;
  await page.route('https://accounts.google.com/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Google OAuth Stub</title>Redirected' }));
  await page.route('**/api/v1/bootstrap', route => route.fulfill({
    status: bootstrapUnavailable ? 503 : 200,
    json: bootstrapUnavailable ? { detail: 'Sign-in setup is temporarily unavailable.' }
      : { googleClientId: workspaceConfigured ? clientId : null, setupAvailable: !workspaceConfigured },
  }));
  await page.route('**/api/v1/auth/google/start', route => route.fulfill({ status: 200, json: { authorizationUrl: authUrl } }));
  await page.route('**/api/v1/setup/start', route => route.fulfill({ status: 200, json: { authorizationUrl: authUrl } }));

  await page.goto(WEB + '/sign-in');
  await expect(page.getByRole('alert')).toContainText('Sign-in setup is temporarily unavailable.');
  bootstrapUnavailable = false;
  await page.getByRole('region', { name: 'Notifications' }).getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByText('Workspace setup is required.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toHaveCount(0);

  const journeys = [
    { origin: ADMIN, setup: true, heading: 'Set up the first administrator' },
    { origin: WEB, setup: false, heading: 'Sign in to your workspace' },
    { origin: ADMIN, setup: false, heading: 'Sign in to Admin' },
  ];
  for (const { origin, setup, heading } of journeys) {
    workspaceConfigured = !setup;
    await page.goto(origin + (setup ? '/manage/setup' : '/sign-in?auth_error=cancelled'));
    await expect(page).toHaveURL(origin + (setup ? '/sign-in' : '/sign-in?auth_error=cancelled'));
    const layout = page.locator('main[data-auth-layout]');
    await expect(layout.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await expect(layout.getByRole('heading', { level: 1, name: heading })).toHaveCSS('font-size', '18px');
    await expect(layout).toHaveCSS('background-color', 'rgb(244, 245, 247)');
    if (setup) {
      expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations).toEqual([]);
      const submit = page.getByRole('button', { name: 'Continue to Google' });
      await expect(submit).toHaveCSS('font-size', '13.5px');
      await expect(submit).toHaveCSS('font-weight', '500');
      await expect(submit).toHaveCSS('border-top-left-radius', '9px');
      await expect(submit).toHaveCSS('height', '40px');
      await expect(submit).toHaveCSS('color', 'rgb(255, 255, 255)');
      await expect(submit).toHaveCSS('background-color', 'rgb(24, 24, 27)');
      await expect(submit).toHaveCSS('background-image', 'none');
      await expect(submit).toHaveCSS('box-shadow', /rgba\(15, 18, 25, 0\.22\) 0px 1px 2px 0px/);
      const secretInput = page.getByLabel('One-time setup secret');
      await expect(secretInput).toHaveAttribute('type', 'password');
      await page.getByRole('button', { name: 'Show password' }).last().click();
      await expect(secretInput).toHaveAttribute('type', 'text');
      await page.getByRole('button', { name: 'Hide password' }).click();
      await expect(secretInput).toHaveAttribute('type', 'password');
      const field = page.getByLabel('Google client ID');
      await field.press('Tab');
      await expect(page.getByLabel('Google client secret')).toBeFocused();
      await page.getByLabel('Google client ID').fill(clientId);
      await page.getByLabel('Google client secret').fill(clientSecret);
      await page.getByLabel('Allowed origins, separated by commas').fill(ADMIN + ', ' + WEB);
      await page.getByLabel('One-time setup secret').fill(setupToken);
      const [request] = await Promise.all([page.waitForRequest(origin + '/api/v1/setup/start'), submit.click()]);
      expect(request.postDataJSON()).toMatchObject({ clientId, clientSecret, origins: [ADMIN, WEB], setupToken });
      await expect(page).toHaveURL(authUrl);
    } else {
      await expect(page.getByRole('alert')).toContainText('Google sign-in was cancelled.');
      await expect(page.getByLabel('One-time setup secret')).toHaveCount(0);
      const button = page.getByRole('button', { name: 'Continue with Google' });
      await expect(button).toBeVisible();
      await expect(button).toHaveCSS('height', '40px');
      await expect(button).toHaveCSS('border-top-left-radius', '9px');
      await expect(button).toHaveCSS('background-color', 'rgb(255, 255, 255)');
      await expect(button).toHaveCSS('border-top-color', 'rgb(230, 230, 230)');
      await expect(button).toHaveCSS('font-weight', '500');
      await expect(button.locator('svg')).toBeVisible();
      expect(await button.evaluate(el => Math.round(el.getBoundingClientRect().width))).toBe(await button.evaluate(el => {
        const parent = el.parentElement;
        if (!parent) return 0;
        const style = getComputedStyle(parent);
        return Math.round(parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight));
      }));
      expect(await page.evaluate(() => document.documentElement.scrollWidth === window.innerWidth)).toBe(true);
      if (origin === WEB) {
        expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations).toEqual([]);
      }
      const [request] = await Promise.all([page.waitForRequest(origin + '/api/v1/auth/google/start'), button.click()]);
      expect(request.postDataJSON()).toEqual({});
      await expect(page).toHaveURL(authUrl);
    }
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
  return { context, page: await context.newPage(), email, name };
}

async function clickNavLink(page: import('@playwright/test').Page, name: string, container: string) {
  const openDrawer = page.getByRole('button', { name: 'Open navigation' });
  if (await openDrawer.isVisible()) {
    await openDrawer.click();
    await page.getByRole('dialog', { name: container }).getByRole('link', { name }).click();
    return;
  }
  await page.getByRole('complementary', { name: container }).getByRole('link', { name }).click();
}

function getInspector(page: import('@playwright/test').Page, name: string) {
  return page.getByRole('complementary', { name }).or(page.getByRole('dialog', { name }));
}

async function confirmDialog(page: import('@playwright/test').Page, title: string, buttonName: string) {
  const dialog = page.getByRole('dialog', { name: title });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: buttonName, exact: true }).click();
}

test('Inbox opens tracker notices and carries chat between two browser sessions', async ({ browser }) => {
  test.setTimeout(50_000);
  const owner = await actor(browser);
  const member = await actor(browser);
  const prior = (await database.query("SELECT value FROM platform.settings WHERE key='CHAT_ENABLED'")).rows[0].value;
  await database.query("UPDATE platform.settings SET value='true' WHERE key='CHAT_ENABLED'");
  const csrf = (await owner.context.cookies()).find(cookie => cookie.name === 'dblue-local-csrf')!.value;
  const headers = { Origin: WEB, 'x-csrf-token': csrf };
  async function openNav(page: typeof owner.page) {
    const button = page.getByRole('button', { name: 'Open navigation' });
    if (await button.isVisible()) await button.click();
  }
  try {
    const created = await owner.page.request.post(WEB + '/api/v1/trackers', {
      headers, data: { name: 'Inbox test tracker', timeZone: 'UTC' },
    });
    expect(created.status()).toBe(201);
    const { id } = await created.json();
    const added = await owner.page.request.post(WEB + '/api/v1/trackers/' + id + '/members', {
      headers, data: { email: member.email },
    });
    expect(added.status()).toBe(204);

    await member.page.goto('/inbox');
    await member.page.getByRole('button', { name: /Tracker access granted/ }).click();
    await expect(member.page.getByRole('heading', { name: 'Inbox test tracker' })).toBeVisible();

    await owner.page.goto('/apps/consistency-tracker/' + id);
    await expect(owner.page.getByRole('heading', { name: 'Inbox test tracker' })).toBeVisible();
    await openNav(owner.page);
    await owner.page.getByRole('button', { name: 'New chat' }).click();
    await owner.page.getByRole('dialog', { name: 'New chat' }).getByRole('button', { name: member.name }).click();
    const composer = owner.page.getByRole('textbox', { name: 'Write a message' });
    await composer.fill('Hello from the Inbox');
    const expand = owner.page.getByRole('button', { name: 'Expand chat' });
    if (await expand.isVisible()) {
      await expand.click();
      await expect(composer).toHaveValue('Hello from the Inbox');
      await owner.page.getByRole('button', { name: 'Restore chat' }).click();
    }
    await owner.page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(owner.page.getByText('Hello from the Inbox', { exact: true })).toBeVisible();

    await member.page.goto('/inbox?type=CHAT');
    await member.page.getByRole('button', { name: new RegExp(owner.name) }).click();
    await expect(member.page.getByText('Hello from the Inbox', { exact: true })).toBeVisible();
    await member.page.getByRole('textbox', { name: 'Write a message' }).fill('Received from the Inbox');
    await member.page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(member.page.getByText('Received from the Inbox', { exact: true })).toBeVisible();
    await owner.page.bringToFront();
    await expect(owner.page.getByText('Received from the Inbox', { exact: true })).toBeVisible({ timeout: 12000 });
  } finally {
    await database.query("UPDATE platform.settings SET value=$1 WHERE key='CHAT_ENABLED'", [JSON.stringify(prior)]);
    await owner.context.close();
    await member.context.close();
  }
});

test('two users manage per-member repeatable tasks, day modal, visibility, and monthly green heatmaps', async ({ browser }) => {
  const owner = await actor(browser);
  const member = await actor(browser);
  try {
    await owner.page.goto('/');
    await expect(owner.page.getByRole('heading', { name: 'All tools' })).toBeVisible();
    await owner.page.getByRole('link', { name: 'Consistency Tracker', exact: false }).last().click();
    await owner.page.getByRole('main').getByRole('button', { name: 'New tracker' }).click();
    const createPanel = getInspector(owner.page, 'New tracker');
    await createPanel.getByLabel('Tracker name').fill('Browser consistency');
    await createPanel.getByRole('button', { name: 'Create tracker' }).click();
    await confirmDialog(owner.page, 'Create tracker?', 'Create tracker');
    await expect(owner.page.getByRole('heading', { name: 'Browser consistency' })).toBeVisible();
    await expect(owner.page.getByRole('article', { name: /\(You\) heatmap/ })).toBeVisible();
    const resize = owner.page.getByRole('separator', { name: 'Resize secondary navigation' });
    if (await resize.isVisible()) {
      const handle = (await resize.boundingBox())!;
      await owner.page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
      await owner.page.mouse.down();
      await owner.page.mouse.move(handle.x + handle.width / 2 + 30, handle.y + handle.height / 2, { steps: 5 });
      await owner.page.mouse.up();
      await expect(resize).toHaveAttribute('aria-valuenow', '302');
      await resize.press('ArrowLeft');
      await expect(resize).toHaveAttribute('aria-valuenow', '286');
    }
    const monthVisibility = owner.page.getByRole('group', { name: 'Month visibility' });
    await expect(monthVisibility.getByRole('button', { name: 'Shared' })).toHaveAttribute('aria-pressed', 'true');

    // Add a repeatable task via the Day Modal and verify exact GitHub green + visibility toggle
    const today = new Date().toISOString().slice(0, 10);
    await owner.page.getByRole('button', { name: new RegExp(today) }).click();
    const dayDialog = owner.page.getByRole('dialog', { name: new RegExp(today.slice(0, 4)) });
    await expect(dayDialog).toBeVisible();
    await dayDialog.getByLabel('Add task for this day').fill('Read 20 pages');
    await dayDialog.getByRole('checkbox', { name: /Repeat daily from/ }).press('Space');
    await dayDialog.getByRole('button', { name: 'Add', exact: true }).click();
    await confirmDialog(owner.page, 'Add task?', 'Add task');
    await expect(dayDialog.getByText('Read 20 pages')).toBeVisible();
    await expect(dayDialog.getByText('Repeated')).toBeVisible();

    // Add a one-off task (unchecked)
    await dayDialog.getByLabel('Add task for this day').fill('Write summary');
    await dayDialog.getByRole('button', { name: 'Add', exact: true }).click();
    await confirmDialog(owner.page, 'Add task?', 'Add task');
    await expect(dayDialog.getByText('Write summary')).toBeVisible();

    // Check repeatable task => 1/2 = 50% => GitHub green level 2
    let releaseCheck = () => {};
    const checkGate = new Promise<void>(resolve => { releaseCheck = resolve; });
    await owner.page.route('**/days/*/tasks/*', async route => { await checkGate; await route.continue(); }, { times: 1 });
    await dayDialog.getByRole('checkbox', { name: 'Read 20 pages' }).click();
    const confirmTask = owner.page.getByRole('dialog', { name: 'Mark task complete?' });
    await expect(confirmTask).toBeVisible();
    const confirmTaskBtn = confirmTask.getByRole('button', { name: 'Mark complete', exact: true });
    try {
      await confirmTaskBtn.click();
      await expect(confirmTaskBtn).toBeDisabled();
      await expect(confirmTaskBtn.locator('[data-slot="spinner"]')).toBeVisible();
    } finally { releaseCheck(); }
    await expect(dayDialog.getByText('1 of 2 tasks completed · 50%')).toBeVisible();

    const dayVisibility = dayDialog.getByRole('group', { name: 'Day visibility' });
    await expect(dayVisibility.getByRole('button', { name: 'Shared' })).toHaveAttribute('aria-pressed', 'true');
    await dayVisibility.getByRole('button', { name: 'Private' }).click();
    await confirmDialog(owner.page, 'Make this day private?', 'Make private');
    await expect(dayVisibility.getByRole('button', { name: 'Private' })).toHaveAttribute('aria-pressed', 'true');
    await dayVisibility.getByRole('button', { name: 'Shared' }).click();
    await confirmDialog(owner.page, 'Share this day with members?', 'Share day');

    // Run axe accessibility check on the tracker page with modal closed
    await dayDialog.getByRole('button', { name: 'Done', exact: true }).click();
    const completedDay = owner.page.getByRole('button', { name: new RegExp(today) });
    await expect(completedDay).toHaveAttribute('data-level', '2');
    await expect(completedDay).toHaveCSS('background-color', 'rgb(64, 196, 99)');
    expect((await new AxeBuilder({ page: owner.page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([]);

    // Invite member & confirm independent empty task set
    await owner.page.getByRole('button', { name: 'Members', exact: true }).click();
    const membersPanel = getInspector(owner.page, 'Members');
    await membersPanel.getByLabel('Admitted account email').fill(member.email);
    await membersPanel.getByRole('button', { name: 'Add member' }).click();
    await confirmDialog(owner.page, 'Add member?', 'Add member');
    await expect(membersPanel.getByText(member.email)).toBeVisible();
    await membersPanel.getByRole('button', { name: 'Close panel' }).last().click();

    const direct = owner.page.url();
    await member.page.goto(direct);
    const ownersSharedCard = member.page.getByRole('article', { name: `${owner.name} heatmap`, exact: true });
    await expect(ownersSharedCard.getByRole('button', { name: new RegExp(today) })).toHaveAttribute('data-level', '2');
    await monthVisibility.getByRole('button', { name: 'Private' }).click();
    await confirmDialog(owner.page, 'Make this month private?', 'Make private');
    await expect(monthVisibility.getByRole('button', { name: 'Private' })).toHaveAttribute('aria-pressed', 'true');
    await member.page.reload();
    await expect(member.page.getByRole('article', { name: /\(You\) heatmap/ })).toBeVisible();
    await expect(ownersSharedCard).toHaveCount(0);
    await monthVisibility.getByRole('button', { name: 'Shared' }).click();
    await confirmDialog(owner.page, 'Share this month with members?', 'Share month');
    await expect(monthVisibility.getByRole('button', { name: 'Shared' })).toHaveAttribute('aria-pressed', 'true');
    await member.page.reload();
    await expect(ownersSharedCard.getByRole('button', { name: new RegExp(today) })).toHaveAttribute('data-level', '2');
    await member.page.getByRole('button', { name: 'Tasks', exact: true }).click();
    const memberTasksPanel = getInspector(member.page, 'My tasks');
    await expect(memberTasksPanel.getByText(/No tasks yet/)).toBeVisible();
    await memberTasksPanel.getByRole('button', { name: 'Close panel' }).last().click();

    // Cache reuse on return visit
    let revisitFetches = 0;
    owner.page.on('request', request => {
      const url = new URL(request.url());
      if (url.pathname.endsWith('/heatmap') && !url.searchParams.has('memberId')) revisitFetches++;
    });
    await clickNavLink(owner.page, 'All tools', 'Tool entities');
    await expect(owner.page.getByRole('heading', { name: 'All tools' })).toBeVisible();
    await owner.page.getByRole('link', { name: 'Consistency Tracker', exact: false }).last().click();
    await clickNavLink(owner.page, 'Browser consistency', 'Tool entities');
    await expect(owner.page.getByRole('article', { name: /\(You\) heatmap/ }).getByRole('button', { name: new RegExp(today) })).toHaveAttribute('data-level', '2');
    expect(revisitFetches).toBe(0);

    // Owner skips repeatable task for today only => remaining 0/1 = 0% (level 0)
    const ownerCard = owner.page.getByRole('article', { name: /\(You\) heatmap/ });
    await ownerCard.getByRole('button', { name: new RegExp(today) }).click();
    await dayDialog.getByRole('button', { name: 'Skip day' }).click();
    const [skipResult] = await Promise.all([
      owner.page.waitForResponse(response => response.request().method() === 'PUT' && response.url().includes('/days/' + today + '/tasks/')),
      confirmDialog(owner.page, 'Remove for this day only?', 'Skip day'),
    ]);
    expect(skipResult.status()).toBe(200);
    await expect(dayDialog.getByText('Read 20 pages')).toHaveCount(0);
    await dayDialog.getByRole('button', { name: 'Done', exact: true }).click();

    // Remove member and confirm access revoked
    await owner.page.getByRole('button', { name: 'Members', exact: true }).click();
    await membersPanel.getByRole('button', { name: 'Remove', exact: true }).click();
    await confirmDialog(owner.page, 'Remove member?', 'Remove member');
    await expect(membersPanel.getByText(member.email)).toHaveCount(0);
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
    await expect(admin.page.getByRole('heading', { name: 'Provider credentials' })).toBeVisible();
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
    await admin.page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await confirmDialog(admin.page, 'Save configuration changes?', 'Save changes');
    await expect(admin.page.getByText('1 change saved')).toBeVisible();
    await clickNavLink(admin.page, 'Audit history', 'Administration');
    const audit = admin.page.getByRole('listitem').filter({ hasText: 'REQUEST_CONCURRENCY' }).first();
    await audit.getByRole('button', { name: 'Review restore' }).click();
    await confirmDialog(admin.page, 'Restore previous setting?', 'Restore setting');
    await expect(admin.page.getByRole('dialog', { name: 'Restore previous setting?' })).toHaveCount(0);
    await clickNavLink(admin.page, 'Settings', 'Administration');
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
    await user.page.getByRole('main').getByRole('button', { name: 'New tracker' }).click();
    const createPanel = getInspector(user.page, 'New tracker');
    await createPanel.getByLabel('Tracker name').fill('Cached calendar');
    await createPanel.getByRole('button', { name: 'Create tracker' }).click();
    await confirmDialog(user.page, 'Create tracker?', 'Create tracker');
    await expect(user.page.getByRole('heading', { name: 'Browser consistency' }).or(user.page.getByRole('heading', { name: 'Cached calendar' }))).toBeVisible();
    await clickNavLink(user.page, 'All tools', 'Tool entities');
    await expect(user.page.getByRole('heading', { name: 'All tools' })).toBeVisible();
    await user.page.route('**/api/v1/trackers/*/heatmap*', async route => { await gate; await route.continue(); });
    await user.page.getByRole('link', { name: 'Consistency Tracker', exact: false }).last().click();
    await clickNavLink(user.page, 'Cached calendar', 'Tool entities');
    await user.page.getByRole('button', { name: 'You', exact: true }).click();
    const heatmap = user.page.getByRole('heading', { name: /Your heatmap/ });
    await expect(heatmap.getByRole('status')).toHaveText('Refreshing…');
    await expect(user.page.getByRole('button', { name: 'Inspect details' })).toBeVisible();
    await expect(user.page.getByRole('status', { name: 'Loading heatmap' })).toHaveCount(0);
    release();
    await expect(heatmap.getByRole('status')).toHaveCount(0);
  } finally {
    release();
    await user.context.close();
  }
});
