# Dblue

Dblue is a web workspace with a shared NestJS API and a separate admin app. Its first tool is the Consistency Tracker. Tracker owners manage membership, while each member keeps their own daily check-ins, heatmap, and streaks.

## Requirements

Use Node.js 24.22.1, pnpm 11.22.0, Git, and a running Docker engine with Compose. The local database runs on PostgreSQL 17. Hosted staging uses Neon and Vercel. OAuth requires an approved Google web client.

## Local setup

From the repository root:

```powershell
pnpm install --frozen-lockfile
pnpm env:local
pnpm db:up
pnpm db:migrate
pnpm db:migrate:test
pnpm build
```

`pnpm env:local` creates `.env.local` with fresh local credentials and a one-time admin setup token. Keep that file private. The migrator and API use separate credentials. PostgreSQL binds to loopback on port 55432. Re-running migration applies only pending revisions.

### Persistent development on Windows

Install the workspace's Windows sign-in task once from the repository root:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/local-dev.ps1 -Action install
```

The task starts Docker Desktop if needed, starts the local PostgreSQL container, applies pending development migrations, and runs Web, Admin, and the API in watch mode. Browser changes reload through Vite. Nest rebuilds and restarts after API source changes. The task runs without an open terminal and starts at Windows sign-in. It only accepts the local development database. Logs are in `.dblue-dev`.

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/local-dev.ps1 -Action status
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/local-dev.ps1 -Action stop
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/local-dev.ps1 -Action start
```

Run `stop` before Playwright so it can start its own servers and use the isolated test database. Run `start` after testing to resume ordinary development. The local PostgreSQL container and its data remain available when the app servers stop.

### Manual development

Run these in separate terminals from the repository root:

```powershell
pnpm dev:api
pnpm --filter @dblue/web dev --host localhost
pnpm --filter @dblue/admin dev --host localhost
```

The API runs at `http://localhost:3000/api/v1/health`. The workspace runs at `http://localhost:5173` and admin at `http://localhost:5174`. Both browser apps proxy `/api/*` to NestJS in development. Rebuild before restarting the compiled API after backend changes.

### First Google administrator

1. Authorize `http://localhost`, `http://localhost:5173`, and `http://localhost:5174` as JavaScript origins in the Google web OAuth client. Use the browser hostnames exactly as shown. [Google Identity Services setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)
2. Open `http://localhost:5174/sign-in`. On a fresh database, this screen shows first-time setup. Enter the Google client ID, both approved origins, and the token in the private local env file. Continue to Google and sign in as the initial administrator. Existing `/manage/setup` links still open the Admin sign-in flow.
3. Confirm the Settings page opens. Retire the setup token from the API environment once setup completes. The database records setup completion independently.
4. For each regular tester, use Admin → Access to admit their Google account. An admitted user signs in through the workspace before using trackers. The admission flow binds verified Google identity on first sign-in. A Google-hosted address or managed Workspace identity is required for email-based admission.
5. Create a tracker and add an admitted tester by exact account email. Each member sees their own progress. Archiving a tracker or removing a member retains historical records.

## Build, contracts, and tests

```powershell
pnpm exec turbo run build lint typecheck test:unit
pnpm contract:generate
pnpm test:integration
pnpm exec playwright install chromium
pnpm test:e2e
```

Run integration and browser checks against the isolated `dblue_test` database. Stop ordinary dev servers before Playwright starts its test servers. Tests create synthetic account sessions directly in the test database and exercise actual HTTP and browser flows. Use a registered Google client and approved accounts to verify provider sign-in separately.

| Location | Contents |
| --- | --- |
| `apps/api/src` | NestJS modules, authorization, settings, and raw SQL repositories |
| `apps/api/test` | Calendar and real PostgreSQL API tests |
| `apps/web/src` | Workspace shell, Zustand state, request queue, tracker screens |
| `apps/admin/src` | First-admin setup, settings, admission, and audit screens |
| `packages/ui/src/components` | Shared shadcn/ui registry components used by Web and Admin |
| `packages/ui/src/theme.css` | Tailwind 4 tokens and font imports |
| `packages/api-client` | Shared client and generated OpenAPI schema and types |
| `packages/constants/src` | Canonical named constants |
| `db/migrations` | Ordered SQL migrations applied by dbmate |
| `tests/e2e` | Browser flows across the real local API and frontend processes |

Vite and NestJS write build artifacts to each app's `dist/`. Commit the OpenAPI schema and generated types. Review changes to the generated client along with endpoint changes.

The Web and Admin `components.json` files target the shared `@dblue/ui` catalogue. To add a missing component, run `pnpm dlx shadcn@latest add <component>` from `apps/web` or `apps/admin`, then review the generated code and dependencies in `packages/ui`. Use the Dblue theme and the [Web rulebook](brainstorming/07-web-rulebook.md#mandatory-shadcnui-components) when composing features.

## Inbox, chat, and notifications

The API modules live under `apps/api/src/modules/chat`, `notifications`, and `scheduled-jobs`. Web components are in `apps/web/src/features/inbox`. The mail HTML template is packaged with the API and the browser push worker is served from `apps/web/public`.

Apply local migrations with `pnpm db:migrate` and `pnpm db:migrate:test`. Use Admin → Settings → Chat to enable the local feature, then open a tracker shared with another active user and choose **New chat** from the Inbox above Profile. Run `pnpm test:integration` and `pnpm test:e2e -g "Inbox opens"` for the focused flows. Live transport and scheduler setup are covered in the [combined implementation runbook](brainstorming/21-notifications-inbox-chat-implementation-runbook.md#8-local-enablement-and-hosted-trigger-handoff).

## Staging

The owner imports the repository into Vercel with separate projects for `apps/web`, `apps/admin`, and `apps/api`. See the [folder and deployment guide](brainstorming/05-folder-and-file-structure-rules.md). Configure the API project with the pooled Neon credential and a secure one-time setup token, and run the migrations through a separate direct Neon connection before deployment.

For the API project use **NestJS**, root `apps/api`, Node.js `24.x`, and include source outside the root directory. Use the default NestJS build and output settings. The API's `vercel.json` pins the pnpm install and compiles the shared constants before NestJS packaging. If a deployment predates that file and its install log shows `npm install`, set the following **Install Command** in **Settings → Build and Deployment** before retrying an authorized deployment. [Vercel package manager settings](https://vercel.com/docs/package-managers) · [NestJS deployment](https://vercel.com/docs/frameworks/backend/nestjs)

```sh
npx --yes pnpm@11.22.0 install --frozen-lockfile && npx --yes pnpm@11.22.0 --filter @dblue/constants build
```

Set the Vercel production branch to `master` on all three projects and configure the `main` preview to use the isolated staging API and database. When Vercel assigns the three preview hostnames, add the same-origin frontend rewrites using the actual hostnames, without schemes:

```powershell
node scripts/configure-rewrites.cjs <web-host> <admin-host> <api-host>
```

Review the generated Vercel configuration before deploying. Assign staging credentials and Google origins to staging only. Use the hosted admin setup flow once and run the staging smoke checks. Cloudflare can be configured later when a custom domain is available. Production deployment requires separate authorization.
