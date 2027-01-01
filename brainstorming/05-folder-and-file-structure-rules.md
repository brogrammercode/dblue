# Folder and File Structure Rules

Use one Turborepo monorepo with three deployable apps. Turborepo runs and caches tasks. pnpm installs dependencies and links packages within the workspace. Organize code by feature inside each app so a new tool has a clear home in the web workspace, the shared API, and the database. Create folders as their first files are needed.

## Repository Layout

```text
.
├── apps/
│   ├── web/                      # React workspace and tool screens
│   │   ├── src/
│   │   │   ├── app/              # Router, providers, shell, workspace store
│   │   │   └── features/
│   │   │       ├── catalog/      # Launcher and tool discovery
│   │   │       └── tools/        # One folder per tool
│   │   ├── public/               # Assets that need fixed URLs
│   │   └── vercel.json           # API rewrite, SPA fallback, headers
│   ├── admin/                    # React administration app
│   │   ├── src/
│   │   │   ├── app/              # Admin routing, shell, and providers
│   │   │   └── features/         # Admin screens grouped by feature
│   │   └── vercel.json
│   └── api/                      # NestJS API for web and admin
│       ├── src/
│       │   ├── main.ts
│       │   ├── app.module.ts
│       │   ├── config/           # Server environment validation
│       │   ├── database/         # Connection pool and transaction setup
│       │   ├── integrations/     # Google, Gmail SMTP, and Firebase adapters
│       │   └── modules/
│       │       ├── auth/         # Sign-in and sessions
│       │       ├── platform/     # Shared product features, such as favorites
│       │       └── tools/        # One NestJS module per tool that needs the API
│       └── test/                 # API integration tests
├── packages/
│   ├── ui/                       # React components and Tailwind theme tokens
│   └── api-client/               # Shared HTTP client and generated API types
├── db/
│   └── migrations/               # Ordered dbmate SQL migrations
├── tests/
│   └── e2e/                      # Playwright flows across deployed apps
├── .github/workflows/            # Continuous integration
├── brainstorming/                # Product and architecture decisions
├── AGENTS.md                     # Contributor instructions
├── README.md                     # Setup, commands, and repository map
├── package.json                  # Root scripts, pnpm version, pinned turbo dependency
├── turbo.json                    # Task graph, inputs, outputs, and cache rules
├── tsconfig.base.json             # Shared TypeScript configuration
├── .node-version                 # Node version used in development and CI
├── pnpm-workspace.yaml
└── pnpm-lock.yaml
```

Each deployable app has its own `package.json`. Web, admin, and API each map to their own Vercel project. The pnpm workspace and lockfile live at the root.

## Turborepo Task and Cache Rules

`pnpm exec turbo run build` uses pnpm to launch the repository's pinned `turbo` executable. Turbo then decides which builds to run and which outputs to restore from cache. [Turborepo dependency management](https://turborepo.dev/docs/crafting-your-repository/managing-dependencies)

| Task                                               | Cache policy                                                                                                                                                                                        |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `build`                                            | Cache `dist/**` for Vite, NestJS compilation, and shared packages that compile. Declare package dependencies with `workspace:*` and use `^build` so changes to those packages invalidate consumers. |
| `lint`, `typecheck`, `test:unit`                   | Cache successful deterministic runs. Use Vitest run mode with fixtures and mocks, and limit any generated reports to non-sensitive test data.                                                       |
| `dev`                                              | Run as a persistent, uncached task. Give web, admin, and API distinct local ports.                                                                                                                  |
| `test:integration`, `test:e2e`, `verify:contracts` | Run fresh. Integration and browser tests use isolated test environments. The contract check regenerates client types and fails if the committed output differs.                                     |
| Database migrations and deployment smoke tests     | Run as explicit release steps against the intended environment. Check their results on that deployment.                                                                                             |

Use this as the starting root `turbo.json`. Each package implements only the scripts it needs. Add the shared TypeScript config and Node version file shown above when setting up the workspace. If shared packages are consumed as source instead of producing `dist/`, give them a transit task so consumers still invalidate when their source changes. [Turborepo task configuration](https://turborepo.dev/docs/crafting-your-repository/configuring-tasks)

```json
{
  "$schema": "https://turborepo.dev/schema.json",
  "globalDependencies": ["tsconfig.base.json", ".node-version"],
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"],
      "env": ["VITE_*"],
      "inputs": ["$TURBO_DEFAULT$", ".env", ".env.*", "!.env.example"]
    },
    "lint": { "dependsOn": ["^build"], "outputs": [] },
    "typecheck": { "dependsOn": ["^build"], "outputs": [] },
    "test:unit": { "dependsOn": ["^build"], "outputs": [] },
    "test:integration": { "dependsOn": ["^build"], "cache": false },
    "test:e2e": { "cache": false },
    "verify:contracts": { "cache": false },
    "dev": { "cache": false, "persistent": true }
  }
}
```

- Run `pnpm exec turbo run build lint typecheck test:unit` from the repository root. Run `pnpm exec turbo run build --filter=@dblue/web` to build the workspace app and its dependencies. Pin Node and pnpm consistently across Vercel, local development, and CI.
- Keep Turbo's strict environment mode. Include build-time inputs such as public `VITE_*` variables, Vite `.env` files, and relevant root configs in the task hash. If a package reads a shared root configuration file, declare it via `globalDependencies` or the affected task's `inputs`. Keep database, Google OAuth server, SMTP, and Firebase Admin secrets at runtime. Exclude `.env` files, private fixtures, live responses, and sensitive logs from cache artifacts. [Turborepo environment variables](https://turborepo.dev/docs/crafting-your-repository/using-environment-variables)
- Vercel enables its remote cache automatically for Turbo commands in Vercel builds. For optional local access, run `pnpm exec turbo login` and `pnpm exec turbo link` from the repository root. For trusted GitHub Actions jobs, prefer Vercel's short-lived OIDC credentials and restrict write access to trusted workflows. Run untrusted PR jobs with `--cache=local:rw` and without remote-cache credentials. [Vercel Remote Cache](https://vercel.com/docs/monorepos/remote-caching) · [External CI authentication](https://vercel.com/docs/monorepos/remote-caching/external-ci-cd)
- Verify a clean build, then repeat it with the same inputs and confirm a cache hit restores `dist/`. Change a shared package and a public frontend build variable separately to confirm invalidation. Keep logs and artifact scopes in mind when comparing local, CI, and Vercel results. [Turborepo caching](https://turborepo.dev/docs/crafting-your-repository/caching)

## Deploy the Monorepo to Vercel

### 1. Import the same repository three times

Once the three apps build locally and the code is on GitHub, open the Vercel Hobby dashboard. Select **Add New → Project → Import Git Repository**, choose the repository, and apply the settings below. Repeat for each app, beginning with the API so you have its URL before configuring the frontends. A private GitHub repository on Hobby must be under your personal account. [Vercel monorepos](https://vercel.com/docs/monorepos) · [Vercel Git restrictions](https://vercel.com/docs/git)

| Setting                | API                                                                                                                                                                                                                                                       | Web workspace                                                                                               | Admin                                                                                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Suggested project name | `dblue-api`                                                                                                                                                                                                                                               | `dblue-web`                                                                                                 | `dblue-admin`                                                                                                 |
| Root Directory         | `apps/api`                                                                                                                                                                                                                                                | `apps/web`                                                                                                  | `apps/admin`                                                                                                  |
| Framework Preset       | NestJS                                                                                                                                                                                                                                                    | Vite                                                                                                        | Vite                                                                                                          |
| Node.js Version        | `24.x`                                                                                                                                                                                                                                                    | `24.x`                                                                                                      | `24.x`                                                                                                        |
| Install Command        | Pinned pnpm via `apps/api/vercel.json` or the [README dashboard override](../README.md#staging)                                                                                                                                                                                                                     | Automatic from the root pnpm lockfile                                                                       | Automatic from the root pnpm lockfile                                                                         |
| Build Command          | Keep the NestJS preset's default for the first deploy. Cache `nest build` in the Turbo pipeline. Try `pnpm -w exec turbo run build --filter=@dblue/api` on Preview before using it in Production, and verify the NestJS function works after a cache hit. | `pnpm -w exec turbo run build --filter=@dblue/web`, with the package's `build` script running `vite build`. | `pnpm -w exec turbo run build --filter=@dblue/admin`, with the package's `build` script running `vite build`. |
| Output Directory       | Framework default                                                                                                                                                                                                                                         | `dist`                                                                                                      | `dist`                                                                                                        |
| Production Branch      | `master`                                                                                                                                                                                                                                                    | `master`                                                                                                    | `master`                                                                                                        |

In **Settings → Build and Deployment → Root Directory**, keep **Include source files outside of the Root Directory in the Build Step** enabled so Vercel can see the root workspace and shared packages. Set each app's `package.json` name to its matching `@dblue/api`, `@dblue/web`, or `@dblue/admin` filter. Declare shared dependencies such as `@dblue/ui` with `workspace:*`. Commit one root `pnpm-lock.yaml`. Keep Vercel's skip-unaffected-projects setting enabled. Vercel still packages and publishes the deployment. A Turbo cache hit can restore the app build output it consumes. [Deploying Turborepo to Vercel](https://vercel.com/docs/monorepos/turborepo) · [NestJS deployment](https://vercel.com/docs/frameworks/backend/nestjs) · [Vite deployment](https://vercel.com/docs/frameworks/frontend/vite)

### 2. Configure environments and deploy the API

| Project                  | Where to configure                                | Values to set                                                                                                                                                                                                                                                |
| ------------------------ | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| API                      | **Settings → Environment Variables → Production** | Set `DATABASE_URL` to the pooled Neon production URL. Set the allowed Google OAuth client ID and frontend origins. Add SMTP and Firebase server credentials when those features are enabled. Use the exact variable names defined by `apps/api/src/config/`. |
| Web and admin            | **Settings → Environment Variables → Production** | Set public values such as `VITE_GOOGLE_CLIENT_ID` and the public Firebase web configuration where needed. Frontend `VITE_*` values are visible in the browser.                                                                                               |
| Preview for each project | **Settings → Environment Variables → Preview**    | Use a separate Neon database or branch for the API, test accounts for sign-in, and test notification credentials when needed. Scope preview-only frontend values here.                                                                                       |

Run the checked-in migrations from the repository root before the first API deploy. With dbmate installed and the **direct** production Neon URL loaded as `DATABASE_URL` in your release shell, run `dbmate --migrations-dir db/migrations up`. Keep that migration connection out of the app runtime. Configure Production variables before clicking **Deploy** because the first deployment of each Vercel project uses Production settings. Then open the API's assigned domain and check `/api/v1/health` once that route is implemented. [Vercel deployment environments](https://vercel.com/docs/deployments/environments) · [Neon connection pooling](https://neon.com/docs/connect/connection-pooling)

### 3. Connect both frontends to the shared API

Use relative API calls such as `fetch('/api/v1/health')` so the browser stays on the frontend's origin. Put the following in `apps/web/vercel.json` for the initial live hostname. Replace both example hostnames with the actual Vercel project domains. [Vercel external rewrites](https://vercel.com/docs/routing/rewrites)

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "rewrites": [
    {
      "source": "/api/:path*",
      "has": [{ "type": "host", "value": "dblue-web.vercel.app" }],
      "destination": "https://dblue-api.vercel.app/api/:path*"
    },
    { "source": "/apps/:path*", "destination": "/index.html" },
    { "source": "/sign-in", "destination": "/index.html" }
  ]
}
```

Use the same configuration in `apps/admin/vercel.json`, with the actual admin hostname and `/manage/:path*` in place of `/apps/:path*`. Keep tool routes under `/apps/` and admin routes under `/manage/`, or add explicit fallbacks for other client route groups as they are introduced. The scoped fallbacks let JS, CSS, the push service worker, and unmatched API paths resolve normally.

### 4. Verify deployments and add Cloudflare

| Step                          | What to do                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First live check              | Open web and admin on their assigned Vercel domains. From each domain, confirm `/api/v1/health` returns API JSON and reload a nested app route directly. Test Google sign-in and verify a regular account receives `403` from a protected admin endpoint.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Preview routing               | After the first deployments, pushes to other branches create Preview deployments. The example API rewrite only matches the live hostname. For full preview testing, create a `main` branch preview deployment for the API and both frontends, then add a host-specific rewrite in each frontend from its stable staging branch URL to the API's staging branch URL. Find these URLs in the Vercel deployment details. Apply migrations to the test database and confirm Preview Deployment Protection permits the frontend rewrite to reach the staging API. [Vercel branch URLs](https://vercel.com/docs/deployments/generated-urls)                                                                                                                                                                               |
| Custom domains and Cloudflare | Add `app.example.com` and `admin.example.com` in the corresponding Vercel projects' **Settings → Domains**. Use Vercel's exact DNS records in Cloudflare. Once Vercel has verified the domains and provisioned certificates, enable Cloudflare proxying with **Full (strict)** TLS. Allow the certificate-validation path through without redirects or caching. Add the new hostnames to the frontend API rewrites, API origin allowlist, and Google authorized origins. Bypass `/api/*` in Cloudflare Cache Rules and cache only versioned public assets. The API can keep its Vercel URL as the rewrite target. [Vercel reverse proxy setup](https://vercel.com/docs/security/reverse-proxy) · [Cloudflare Full (strict)](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/full-strict/) |
| Regular releases              | Verify the pull request or staging deployment, apply compatible database migrations before the code needs them, and merge `main` into `master` to trigger Production builds after authorization. Check all affected projects in Vercel. If a shared API contract changes, keep it compatible with the previous frontend during the rollout because the projects deploy independently. [Vercel Git deployments](https://vercel.com/docs/git)                                                                                                                                                                                                                                                                                                                                                                                                   |

## Folder and Ownership Rules

| Area                   | Rule                                                                                                                                                                                                                                                                                                     |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entry points           | Keep global routing and providers in `src/app/`. Keep a tool's screens, hooks, and UI state in its own feature folder. Register its ID, route, and catalog metadata in the web app's `tool-registry.ts`.                                                                                                 |
| UI and state           | Use `packages/ui` for reusable components and theme tokens used by both frontends. Use Zustand for shared workspace state such as open tabs. Keep request caching in TanStack Query and tool-specific state inside the tool feature.                                                                     |
| API modules            | Use controllers for HTTP handling, services for business rules, and repository files for parameterized SQL. Validate requests at the controller boundary. Keep external provider clients in `integrations/` and call them through the owning feature's service.                                          |
| Module boundaries      | Web and admin depend on shared packages through their public exports. Keep backend implementations and environment access inside `apps/api`. If two API modules need to interact, use the public service of the module that owns the data.                                                               |
| API contracts          | Keep NestJS DTOs and OpenAPI annotations with their owning module. Generate shared client types into `packages/api-client/src/generated/` and regenerate them whenever the contract changes.                                                                                                             |
| SQL and migrations     | Keep one chronological migration directory so changes across schemas apply in order. Name the owning schema in each migration filename and qualify table references as `schema.table`. Keep query code with the owning API module.                                                                       |
| Assets and files       | Keep imported images and fonts beside the feature or shared component that uses them. Use `public/` for fixed-path files such as `robots.txt` or the push service worker. User uploads belong in Google Drive, with file references in PostgreSQL.                                                       |
| Deployment and secrets | Keep Vercel routing and headers in each app's `vercel.json`. Place `/api/*` rewrites before the frontend SPA fallback. Document Cloudflare DNS and cache rules in the README when configuring them. Commit `.env.example` files with placeholders. Keep real credentials and database dumps outside Git. |

## File Naming and Tests

| Kind                          | Convention and example                                                                                                                                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Folders and tool IDs          | Use `kebab-case`. Use one stable tool ID across its folder, registry entry, and route, such as `<tool-id>` and `/apps/<tool-id>`. PostgreSQL schema and table names use `snake_case`.                        |
| React components and pages    | Use `PascalCase.tsx`, such as `WorkspaceTabs.tsx`. Name hooks like `useOpenTabs.ts` and Zustand stores by purpose, such as `workspace-store.ts`.                                                             |
| NestJS files                  | Use `kebab-case` names with a role suffix, such as `favorites.module.ts`, `favorites.controller.ts`, `favorites.service.ts`, and `favorites.repository.ts`. Place request DTOs beside the module they serve. |
| SQL migrations                | Use dbmate timestamps and descriptive suffixes, such as `20261231090000_platform_create_favorites.sql`. Add a new migration when changing a schema that has already been deployed.                           |
| Unit and component tests      | Place tests near the code, such as `WorkspaceTabs.test.tsx` or `favorites.service.test.ts`. Keep fixtures beside the tests that use them.                                                                    |
| Integration and browser tests | Put API integration tests in `apps/api/test/` and cross-app Playwright tests in `tests/e2e/`. Use descriptive flow names such as `admin-access.spec.ts`.                                                     |

## Adding a Tool

| Step                                  | Place to change                                                                                                      |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Add the screen and register the route | `apps/web/src/features/tools/<tool-id>/` and `apps/web/src/features/catalog/tool-registry.ts`                        |
| Add API logic if needed               | `apps/api/src/modules/tools/<tool-id>/`                                                                              |
| Add persistent tables if needed       | `db/migrations/`, with a schema owned by the tool                                                                    |
| Add tests                             | Beside the changed code for local behavior. Use API integration or browser tests for shared flows and access checks. |
