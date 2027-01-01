# 09 · Overall Platform Setup Runbook

This runbook takes the repository from planning documents to a locally runnable, testable platform with separate Vercel deployments for the workspace, admin, and API. Use the [API](10-api-implementation-runbook.md), [web](11-web-implementation-runbook.md), and [admin](12-admin-implementation-runbook.md) runbooks for implementation. The platform is ready when a user can sign in, open a tool, and revisit cached data, and an authorized admin can change a setting that takes effect without a redeploy.

## Plan metadata

| Field | Value |
| --- | --- |
| Runbook ID | `SETUP-RB-01` |
| Revision and state | Alignment draft 1 · DRAFT |
| Owner, reviewer and approval date | Record in the applicable approved plan |
| Execution mode | Pending G3 |
| Targets | Local, isolated test, staging, and separately authorized production |
| Sources | [Free-tier stack](04-final-tech-stack-free-tier.md), [folder and deployment rules](05-folder-and-file-structure-rules.md), and the API, web, and admin references linked above. |

This is a project-specific planning reference under the [root RUNBOOK.md](../RUNBOOK.md). Use its templates and gates to instantiate the approved plan and task ledger. The reference IDs below identify proposed work. Match existing approval records to their exact scope and revision before executing.

## Objective, scope, and prerequisites

- **In scope** — Workspace tooling, environment isolation, Vercel and Cloudflare delivery, provider prerequisites, CI, and operational handoff.
- **Out of scope** — Feature selection, application implementation details owned by the companion runbooks, paid-plan expansion, and production actions without explicit authorization.
- **Open prerequisites** — Provider ownership, exact project URLs, domain control, regions, quotas, and backup/recovery operator availability require confirmation before the relevant phase.
- **Baseline** — Apply root §4. Inspect existing instructions, Git changes, approved requirements, architecture, relevant code and tests, and environment access. Reconcile existing handoff and ledger records before continuation.

## Lifecycle and phase index

| Gate | Evidence and decision |
| --- | --- |
| G1 · Requirements | Record explicit approval of scope, exclusions, requirement IDs, and acceptance criteria in `MASTER_PLAN.md`. |
| G2 · Architecture | Record the approved design, alternatives, risks, affected boundaries and recovery approach in `ARCHITECTURE.md`. |
| G3 · Planning | Approve the exact plan revision and execution mode. Record dependencies in `TASKS.md` and the starting checkpoint in `HANDOFF.md`. |
| G4 · Implementation | Verify each phase and record evidence. In controlled mode obtain approval for the next phase. In authorized autonomous mode advance when evidence supports it and further authorization is unnecessary. |
| G5 · Verification and closure | Review traceability, unresolved limitations and test evidence. Record owner sign-off. Obtain separate authorization for production deployment. |

The implementation phases below are a planning aid before G3. Use root §8 for qualifying minor changes. Use §§6 and 10 for escalation and resume, and §§12–13 for audits, migration, deployment and recovery.

API health and migrations support setup integration. The API setup contract and admin bootstrap screen must both be available before verified first-admin sign-in. Browser and admin flows may advance against approved contract fixtures, then repeat against staging. Hosted app deployment does not authorize DNS changes or production activation.

| Phase | Milestone | Reference tasks | Exit criteria |
| --- | --- | --- | --- |
| `SETUP-PH-00` | `SETUP-MS-00` | SETUP-T-001–SETUP-T-006 | Authorized objectives, ownership and environment map are reviewable |
| `SETUP-PH-01` | `SETUP-MS-01` | SETUP-T-007–SETUP-T-012 | Pinned tooling and clean-checkout procedure reproduce successfully |
| `SETUP-PH-02` | `SETUP-MS-02` | SETUP-T-013–SETUP-T-018 | Three workspace projects resolve the declared package boundaries |
| `SETUP-PH-03` | `SETUP-MS-03` | SETUP-T-019–SETUP-T-024 | Deterministic task caching and fresh checks behave as documented |
| `SETUP-PH-04` | `SETUP-MS-04` | SETUP-T-025–SETUP-T-036 | Isolated targets, least-privilege credentials, and provider readiness are verified |
| `SETUP-PH-05` | `SETUP-MS-05` | SETUP-T-031–SETUP-T-036 | Companion API, web and admin milestones support the synthetic platform flow |
| `SETUP-PH-06` | `SETUP-MS-06` | SETUP-T-007–SETUP-T-012, SETUP-T-019–SETUP-T-030 | Frozen builds, isolated SQL checks and browser verification have evidence |
| `SETUP-PH-07` | `SETUP-MS-07` | SETUP-T-037–SETUP-T-042 | Independent deploys and environment-specific rewrites are proven in staging |
| `SETUP-PH-08` | `SETUP-MS-08` | SETUP-T-043–SETUP-T-048 | Public hostnames serve valid TLS with the intended cache boundaries |
| `SETUP-PH-09` | `SETUP-MS-09` | SETUP-T-049–SETUP-T-054 | Release and recovery evidence, approvals and operator handoff are reconciled |

Treat earlier phase milestones and applicable cross-runbook milestones as prerequisites. If approved integration sequencing changes that order, record the explicit dependency, owner and verification step in the plan. Apply G4 to implementation phases, including those with release checks.

## Phase 0 · SETUP-PH-00 · Confirm the active decisions

- [ ] Read the [product vision](01-product-vision.md) for the launcher and separate tool experiences. Use the [free-tier stack](04-final-tech-stack-free-tier.md) for current technology choices and the [folder rules](05-folder-and-file-structure-rules.md) for repository and deployment layout.
- [ ] Apply the [API rulebook](06-api-rulebook.md) and [web rulebook](07-web-rulebook.md) for later decisions, particularly Admin Settings as the source of adjustable values. Use the [Dblue design system](08-design-system.md) for all shared surfaces.
- [ ] Check `git status --short --branch` and `git remote -v`. Preserve existing files and changes. Initialize Git only if the repository lacks it. Identify the production branch and update plans if it differs from the agreed `master`.
- [ ] Record the three planned Vercel project names, the source repository owner, the target region, the staging branch, and whether a custom domain is available. Keep credentials in a password manager or the relevant secure provider settings.
- [ ] Confirm that the intended use qualifies for Vercel Hobby. Budget for free-tier ceilings and use an existing domain for Cloudflare if available. Vercel-generated HTTPS URLs allow initial testing while the custom domain is pending. [Vercel Hobby terms](https://vercel.com/legal/terms) · [Neon plan limits](https://neon.com/docs/introduction/plans)

## Phase 1 · SETUP-PH-01 · Prepare the development machine

- [ ] Install Git, Node.js 24 LTS, and pnpm. Choose and pin one supported pnpm release. Install PostgreSQL client tools (`psql`, `pg_dump`, `pg_restore`) and dbmate, and make them available on `PATH`.
- [ ] Use the PostgreSQL client major appropriate for the Neon server version. Record installation instructions and version outputs in the README. Install a local PostgreSQL server only if choosing a local database over an isolated Neon development database.
- [ ] Run the following checks from a new PowerShell session and resolve any version mismatch before generating a lockfile.

```powershell
git --version
node --version
pnpm --version
psql --version
pg_dump --version
pg_restore --version
dbmate --version
```

- [ ] Pick free ports for local development. The examples in these runbooks use web `5173`, admin `5174`, and API `3000`. Document the actual selection in the README and use matching Vite proxy targets and Google development origins.
- [ ] Create a private repository under the owner's personal GitHub account if a remote is needed. Confirm the Vercel Git integration can see that repository. [Vercel Git integration](https://vercel.com/docs/git)

## Phase 2 · SETUP-PH-02 · Lay out the monorepo

- [ ] Create a private root `package.json`, set `packageManager` to the exact pnpm version, declare Node 24 in `engines`, and add the agreed Node version file. Add `pnpm-workspace.yaml` for `apps/*` and `packages/*`. [pnpm workspaces](https://pnpm.io/workspaces)
- [ ] Add `apps/api`, `apps/web`, and `apps/admin` with names `@dblue/api`, `@dblue/web`, and `@dblue/admin`. Add `packages/ui`, `packages/api-client`, and `packages/constants` as their first consumers are implemented.
- [ ] Add `db/migrations`, `.github/workflows`, and `tests/e2e` when each gains its first file. Keep provider integration code and server credentials inside the API. Configure shared package dependencies using `workspace:*`.
- [ ] Keep one root `pnpm-lock.yaml`. Install from the root. Remove nested scaffold lockfiles only after checking that they were generated by the new scaffolds. Verify that all three apps resolve the same shared package versions.
- [ ] Add `.gitignore` entries for dependency and build outputs, `.turbo`, `.vercel`, local secret files, browser artifacts with private state, and database exports. Permit placeholder `.env.example` files. Inspect staged changes and local logs for credentials before committing.
- [ ] Define root commands and update the README with setup, topology, source and test locations, service ports, environment rules, migration steps, and troubleshooting. Use `AGENTS.md` as the repository contributor guide.

## Phase 3 · SETUP-PH-03 · Configure the task graph and shared package contracts

- [ ] Pin Turborepo, TypeScript, ESLint, Prettier, and the agreed test tools in the workspace. Establish shared lint and TypeScript settings used by each app. Keep Node-only config out of browser builds.
- [ ] Add one root `turbo.json` using the task names from the folder guide. Give builds explicit output paths and dependencies. For source-consumed packages, include their source in dependency invalidation through the documented task graph. Declare contract generation inputs and outputs.
- [ ] Enable caching for deterministic builds, lint, type checking, and deterministic unit tests. Mark development servers persistent and uncached. Exclude database migrations, live integration tests, live browser tests, and deployment smoke checks from caching.
- [ ] Build twice and confirm identical inputs can restore outputs. Change one shared component and one API contract separately, then confirm dependent builds invalidate. Keep secrets, fixtures containing real data, and logs with sensitive content out of cache outputs. [Turborepo task configuration](https://turborepo.dev/docs/crafting-your-repository/configuring-tasks)
- [ ] Create package public entry points. Export shared semantic Tailwind tokens from UI, typed HTTP contracts and transport from API client, and named invariants and setting keys from `packages/constants/src/constants.ts`. Use `UPPER_SNAKE_CASE` for constants and constant-map keys.

## Phase 4 · SETUP-PH-04 · Prepare infrastructure and environment inventory

- [ ] Plan distinct development, staging or preview, and production database targets. Put synthetic data and disposable accounts in development and staging. Use Neon branches or separate projects within quota and prevent accidental reuse of the production connection.
- [ ] Record the Neon region, database names, selected PostgreSQL major, pooled runtime endpoints, and direct migration endpoints by environment. Create least-privilege runtime roles and separate migration roles. Verify TLS is enabled and each runtime credential is scoped to its intended database. [Neon pooling](https://neon.com/docs/connect/connection-pooling)
- [ ] Keep runtime credentials and essential bootstrap inputs in the API's server environment. Put the migration credential in the authorized release shell or protected release job. Keep web and admin free of custom application `VITE_*` variables.
- [ ] Define the Admin Settings categories and owners before adding controls. Start with Platform, Security, Workspace, Data and Lists, Integrations, and Notifications. Give each adjustable value a stable key, type, default, validation rules, and visibility. Retain Vercel rewrites, Cloudflare DNS/TLS, and Google/Firebase provider registrations as deployment prerequisites.
- [ ] Create a Google Cloud OAuth web client per environment as needed. Register exact local and public origins. Plan the minimal sign-in scopes and separate `drive.file` consent. Enter public provider IDs in Admin Settings during setup. Enable the Drive API on the project used for file transfers and stay within its no-cost Standard Tier. [Google Identity Services](https://developers.google.com/identity/gsi/web/guides/overview) · [Drive scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
- [ ] When preparing email, use a dedicated Gmail sender with 2-Step Verification and an app password where the account supports it. Keep SMTP credentials server-side and test only with agreed recipients. For push, use Firebase Cloud Messaging on Spark, record the public browser values and web push public key, and provision the Firebase Admin credential separately. [Gmail app passwords](https://support.google.com/accounts/answer/185833) · [Firebase web messaging](https://firebase.google.com/docs/cloud-messaging/web/get-started)

## Phase 5 · SETUP-PH-05 · Build the first platform slice

- [ ] Follow the API runbook through health, migrations, session endpoints, setup, and the public and session-scoped settings read models. Keep migration execution outside application startup.
- [ ] Follow the web runbook through shared design primitives, the shell, direct tool routes, Google sign-in, catalog, Zustand, and the query queue. Use a small synthetic tool or fixtures to exercise the platform without choosing a launch tool.
- [ ] Follow the admin runbook through the restricted first-time setup screen, admin role checks, typed settings forms, revision validation, and audit history. Finish setup before expecting normal Google admin sign-in.
- [ ] Demonstrate the first end-to-end loop with a test account. Sign in, open a registered tool, navigate away and back, then change an authorized setting in admin and verify web observes the new value within its freshness policy.
- [ ] Keep email, Drive, and FCM disabled until their credentials, public settings, integration tests, and environment-specific smoke checks are ready. The platform shell should work while those modules are disabled.

## Phase 6 · SETUP-PH-06 · Verify local development and CI

- [ ] Connect the API to the development database and apply migrations via dbmate with the direct URL. Verify an empty database can migrate from the first migration and that a second `up` is a no-op.
- [ ] Declare `dev` in each application manifest. Configure Vite development servers to rewrite `/api/*` to the local API. Verify that web and admin can access the health route and a nested browser route on reload.
- [ ] After defining the scripts, use these commands to validate a clean checkout. Run the three development server commands in separate terminals.

```powershell
pnpm install --frozen-lockfile
pnpm exec turbo run build lint typecheck test:unit
pnpm --filter @dblue/api dev
pnpm --filter @dblue/web dev
pnpm --filter @dblue/admin dev
```

- [ ] Configure GitHub Actions to check out source, set up pinned Node and pnpm, restore package cache, install from the lockfile, and run the Turbo checks. Use fresh PostgreSQL integration and browser jobs with synthetic fixtures. Install the required Playwright browser in CI and start the app or target the approved preview URL. [Playwright CI](https://playwright.dev/docs/ci)
- [ ] Keep privileged release credentials out of workflows from untrusted pull requests. Preserve normal formatting checks, generated-contract drift checks, and test reports. Review Playwright traces before sharing them.

## Phase 7 · SETUP-PH-07 · Create the three Vercel projects

- [ ] In Vercel, import the same repository three times. Set root directories to `apps/api`, `apps/web`, and `apps/admin`; select NestJS, Vite, and Vite respectively. Use Node 24, workspace files outside project roots, and the selected production branch.
- [ ] Use native NestJS detection and `src/main.ts` for the first API deploy. Use the pinned Turbo build commands from the folder guide for web and admin with `dist` outputs. Confirm a runtime smoke test before relying on any cached API build override. [NestJS on Vercel](https://vercel.com/docs/frameworks/backend/nestjs) · [Turborepo on Vercel](https://vercel.com/docs/monorepos/turborepo)
- [ ] Set Production server credentials before the first API deploy. The first deployment of each project uses Production settings. Apply production migrations with the direct credential, then deploy the API and verify `/api/v1/health`. [Vercel environments](https://vercel.com/docs/deployments/environments)
- [ ] Add host-specific `/api/*` rewrites to web and admin with the actual Vercel API URL. Keep scoped SPA route rewrites after API rules. Deploy the two frontends and verify frontend-origin API requests return JSON, deep links reload, and a regular account cannot use admin operations.
- [ ] Push `main` for staging previews after first deployment. Use the stable staging branch URLs for the three projects, connect staging frontends to the staging API, and confirm the API uses staging settings and database credentials. Resolve Preview Deployment Protection through supported project access before testing cross-project rewrites. [Vercel generated URLs](https://vercel.com/docs/deployments/generated-urls)
- [ ] Complete the first-admin setup separately in each environment. Retire the one-time secret after use. Install the corresponding public provider configuration and verify authenticated admin access on the intended host.

## Phase 8 · SETUP-PH-08 · Configure Cloudflare and verify public delivery

- [ ] Add web and admin custom domains to their respective Vercel projects. Enter the DNS records Vercel specifies in Cloudflare. Verify ownership and the publicly trusted Vercel origin certificates before enabling proxied records.
- [ ] Enable Cloudflare proxying and Full (strict) TLS. Preserve Vercel certificate validation and renewal paths. Add the custom hostnames to the corresponding Vercel rewrites, Google authorized origins, and Admin Settings approval lists. [Vercel reverse proxies](https://vercel.com/docs/security/reverse-proxy) · [Cloudflare Full (strict)](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/full-strict/)
- [ ] Cache versioned public assets only. Set cache bypass for `/api/*`, SPA HTML, and the push service worker. Verify that hashed assets return an edge hit on repeat requests while protected API responses do not, and the API returns `Cache-Control: private, no-store`.
- [ ] Test HTTPS, direct and nested routes, same-origin authentication, admin authorization, and request IDs from both public domains. Exercise a fresh deploy to catch stale HTML and missing chunk references. Keep the initial Vercel project URLs available for diagnosis.

## Phase 9 · SETUP-PH-09 · Release, recover, and hand off

- [ ] Verify the release on staging and record build IDs, applied migration revision, contract revision, settings revision, and test outcomes. Review quota usage across Vercel, Neon, Gmail, Drive, Firebase, and GitHub Actions.
- [ ] Export a protected backup with `pg_dump` before a high-impact migration and test restoring it into a disposable database. Keep backups encrypted and outside Git. Verify old and new code work through the schema transition.
- [ ] Apply compatible production migrations, merge or release through the configured branch, and validate all affected Vercel projects independently. Smoke test sign-in, navigation, permissions, data projection, settings refresh, and every enabled integration.
- [ ] If production breaks, use request IDs and project logs to identify the failing layer. Roll back the affected deployment only when it can use the current schema. Restore a bad setting through audited Admin Settings history. Revert a broken Cloudflare cache or DNS rule independently. Preserve data and capture the failing request without credentials.
- [ ] Record who can deploy, manage DNS, rotate provider credentials, restore a backup, and recover admin access. Document actual URLs, safe health checks, and release procedure in the root README. Close the setup only after there is a repeatable clean-checkout build and an independently verified staging and production smoke test.

## Release Gate and Failure Triage

| Checkpoint | Evidence to capture | If verification fails |
| --- | --- | --- |
| Clean checkout | Pinned Node and pnpm, clean frozen install, three app builds, one workspace lockfile | Compare `packageManager`, `engines`, workspace paths, and Node settings before updating the lockfile. Compare a fresh Turbo build against a restored build. |
| Database selection | Expected environment, role, schema revision, permission checks, and synthetic seed identity in preview | Verify the hostname and database through the secret manager without logging the URL. Compare dbmate status using the direct connection. Check role grants and Vercel environment scope. |
| API health through three paths | JSON from the API project and via both frontend rewrites | Compare host conditions, route prefix, framework preset, and deployed branch URL. An HTML response to an API request often means that a frontend route fallback or protection page took precedence. |
| Sign-in | Successful independent web and admin sessions, explicit denial for unauthorized admin access | Check authorized Google origins, the audience from runtime settings, cookie flags, and actual browser origin. Verify cookies and redirects through the rewrite with DevTools, keeping credential values out of captures. |
| Domain and delivery | Valid HTTPS on public hosts, nested routes on reload, asset cache hit, private API bypass | Compare Cloudflare and Vercel paths independently. Inspect DNS status, certificates, and `CF-Cache-Status`. Disable the failing cache rule or use the recorded Vercel diagnostic URL while restoring delivery. |
| Integration smoke | One approved test send and one private user-owned file flow per enabled feature | Compare provider project, enabled settings, backend credential presence, browser permissions, and quota signals. Disable the affected integration through settings if the rest of the platform can operate safely. |
| Recovery | Restored test copy, confirmed compatible previous deployment, and audited settings restore | Pause the release and run the failing drill in the isolated environment. Resolve data or schema dependency issues before relying on rollback. |

For each live environment, keep a release record with timestamp, Git commit, project deployment URLs, database migration revision, settings revision, observed quotas, and test results. Use the same record when resuming a partially completed release so operators can tell which services already advanced.

## Detailed Execution Checklist

Use these checklists while performing the phases above. Track execution status and verification in the canonical records after the plan is approved.

### Ownership and environment inventory

#### SETUP-T-001 · Checkout inventory

- [ ] Run git status and record branch, commit, and existing changes.
- [ ] Read root and nested contributor guidance.
- [ ] Confirm which runbook decisions supersede older examples.
- [ ] Open the foundation work from a clearly identified baseline.

#### SETUP-T-002 · Service ownership

- [ ] List owners for GitHub, Vercel, Neon, Google, Firebase, and Cloudflare.
- [ ] Have each owner confirm dashboard access.
- [ ] Record account recovery and credential rotation responsibility.
- [ ] Verify free-tier eligibility before onboarding users.

#### SETUP-T-003 · Environment map

- [ ] Write down local, preview, and production hostnames and project names.
- [ ] Map each frontend to the intended API and database.
- [ ] Separate publicly visible origin information from credentials.
- [ ] Review the map before registering any OAuth client.

#### SETUP-T-004 · Scopes and roles

- [ ] List who can deploy, migrate, edit settings, rotate credentials, and restore backups.
- [ ] Separate application roles from provider administrator access.
- [ ] Remove privileges that the planned roles do not need.
- [ ] Use this inventory to check onboarding and offboarding.

#### SETUP-T-005 · Free-tier budgets

- [ ] Read actual quotas in each relevant account dashboard.
- [ ] Record the measurement, scope, and reset period.
- [ ] Set a staging test budget before invoking external providers.
- [ ] Record the fallback expected if a quota is exhausted.

#### SETUP-T-006 · Scope of first release

- [ ] Verify the launcher, auth, settings, and one controlled tool fixture are sufficient.
- [ ] Record the dependency order across API, admin, and web.
- [ ] Gate optional integrations by readiness.
- [ ] Keep test-only fixtures off live navigation.

### Workstation and git

#### SETUP-T-007 · Install tools

- [ ] Confirm Git, Node, pnpm, dbmate, and PostgreSQL commands resolve on PATH.
- [ ] Identify outdated duplicate executables.
- [ ] Restart the shell after installing missing tools.
- [ ] Record supported versions in the README.

#### SETUP-T-008 · Node consistency

- [ ] Pin the Node 24 environment at the root.
- [ ] Confirm the same major on CI and all Vercel projects.
- [ ] Check which executable a new PowerShell session resolves.
- [ ] Compare the first Vercel build log with local version output.

#### SETUP-T-009 · pnpm consistency

- [ ] Set a precise packageManager value.
- [ ] Create workspace globs before dependency installation.
- [ ] Commit a single root lockfile.
- [ ] Verify a frozen install succeeds in a clean worktree.

#### SETUP-T-010 · Developer ports

- [ ] Check which processes use 3000, 5173, and 5174.
- [ ] Configure strict frontend ports and matching API proxy targets.
- [ ] Verify health through both frontend origins.
- [ ] Document any intentional substitutions.

#### SETUP-T-011 · Local secrets

- [ ] Request access to the approved development credential storage.
- [ ] Load API and migration credentials into separate appropriate processes.
- [ ] Verify both browser builds need no secret input.
- [ ] Check terminal history and staged files for accidental disclosure.

#### SETUP-T-012 · Git and repository integration

- [ ] Confirm the Vercel Hobby source repository is under the required account ownership.
- [ ] Authorize Vercel to access the private repository.
- [ ] Check that `master` is the production branch and `main` is the staging preview branch.
- [ ] Keep repository access and app settings permissions distinct.

### Workspace foundation and local checks

#### SETUP-T-013 · Root structure

- [ ] Add the private root manifest and pnpm workspace configuration.
- [ ] Locate the three application roots and shared package roots.
- [ ] Validate pnpm discovers the intended projects.
- [ ] Keep independent lockfiles and stray scaffold artifacts out of the repository.

#### SETUP-T-014 · Shared exports

- [ ] Define public exports for UI, constants, and the generated API client.
- [ ] Declare workspace dependencies in consuming manifests.
- [ ] Check dependency resolution from each supported app.
- [ ] Disallow frontend imports of NestJS implementation and configuration.

#### SETUP-T-015 · Ignore artifacts

- [ ] Ignore local env files, database exports, deploy metadata, and generated private traces.
- [ ] Keep placeholder env examples with only authorized variable names.
- [ ] Inspect staged files before committing.
- [ ] Check that ignored artifacts are absent from the build cache.

#### SETUP-T-016 · Type configuration

- [ ] Choose shared strict TypeScript options.
- [ ] Set separate browser and Node library targets.
- [ ] Check generated types compile in web and admin.
- [ ] Verify module resolution agrees with production builds.

#### SETUP-T-017 · Formatting and lint

- [ ] Configure shared ESLint and Prettier checks.
- [ ] Add scripts to each participating package.
- [ ] Verify a deliberate lint failure reports the owning package.
- [ ] Avoid unrelated formatting of planning files.

#### SETUP-T-018 · Fresh-checkout validation

- [ ] Run frozen install from a separate clean checkout.
- [ ] Start three development servers using README commands.
- [ ] Confirm rewrite connectivity and the expected database target.
- [ ] Correct undocumented assumptions in the onboarding guide.

### Turbo and CI

#### SETUP-T-019 · Cache graph

- [ ] Declare package dependencies, inputs, and build outputs in Turbo.
- [ ] Run two identical builds and compare artifact restoration.
- [ ] Edit one shared package and confirm affected outputs invalidate.
- [ ] Keep migration commands and live smoke tests out of cache reuse.

#### SETUP-T-020 · Shared source checks

- [ ] Verify frontends can import and compile source-consumed packages.
- [ ] Change one UI token and inspect both frontend builds.
- [ ] Change a generated client type and verify both consumers are rechecked.
- [ ] Check a shared source change is visible in Vercel builds.

#### SETUP-T-021 · GitHub checks

- [ ] Install pinned tools in CI before a frozen dependency install.
- [ ] Run formatting, lint, type checks, and builds.
- [ ] Exercise one intentional failing check on a test branch.
- [ ] Verify the CI job can run without protected server secrets.

#### SETUP-T-022 · Database integration CI

- [ ] Use an isolated database credential and environment tag.
- [ ] Apply approved migrations before synthetic fixtures.
- [ ] Block destructive fixture reset against production targets.
- [ ] Check restore or cleanup completed after the test process.

#### SETUP-T-023 · Playwright CI

- [ ] Install the browsers used by the selected suite.
- [ ] Isolate test sessions and use controlled account fixtures.
- [ ] Run live browser checks fresh in a separate job.
- [ ] Review reports and traces for private content before sharing.

#### SETUP-T-024 · Generated client drift

- [ ] Regenerate OpenAPI from the pinned source revision.
- [ ] Run the agreed client generator and compare output.
- [ ] Build web and admin against the emitted client.
- [ ] Fail the check when the contract policy is violated.

### Database and recovery

#### SETUP-T-025 · Neon target selection

- [ ] Record region, database, branch, and role for each environment.
- [ ] Confirm runtime uses a pooled connection and deployment migrations use direct access.
- [ ] Verify the selected project belongs to the correct operator.
- [ ] Check no staging service uses the production database.

#### SETUP-T-026 · Runtime role privileges

- [ ] Grant only required access to owning schemas and operations.
- [ ] Check the runtime role cannot apply schema DDL.
- [ ] Verify migration credentials can apply reviewed files.
- [ ] Record the separate access paths without publishing credentials.

#### SETUP-T-027 · First development migrations

- [ ] Check current_database and current_user through the direct development connection.
- [ ] Run dbmate status and note pending revisions.
- [ ] Apply dbmate up from the repository root.
- [ ] Verify the status is clean and a second up is uneventful.

#### SETUP-T-028 · Compatibility rehearsal

- [ ] Set up an empty test target and a prior-version target.
- [ ] Run the pending migrations against both.
- [ ] Test old and new APIs against the transition schema.
- [ ] Record compatibility before authorizing a production migration.

#### SETUP-T-029 · Restore exercise

- [ ] Take a protected export from an isolated test target.
- [ ] Restore into a clean disposable target.
- [ ] Compare representative row counts and revision metadata.
- [ ] Keep the recovery command and elapsed time in release notes.

#### SETUP-T-030 · Secret rotation rehearsal

- [ ] Rotate a development runtime credential through approved controls.
- [ ] Update the API environment and redeploy the correct project.
- [ ] Test health and a scoped query using the new credential.
- [ ] Confirm the old credential has been invalidated.

### Provider setup and feature readiness

#### SETUP-T-031 · Google sign-in

- [ ] Create a web client for the intended environment.
- [ ] Register exact authorized origins used by web and admin.
- [ ] Put approved public identifiers in Admin Settings.
- [ ] Verify sign-in with controlled accounts on both hosts.

#### SETUP-T-032 · Google Drive

- [ ] Enable Drive API in the proper Google project.
- [ ] Check the consent flow requests only drive.file for uploads.
- [ ] Test with a private synthetic file owned by an approved account.
- [ ] Record revoked access and quota failure behavior.

#### SETUP-T-033 · Gmail SMTP

- [ ] Verify dedicated sender and app-password eligibility.
- [ ] Store the credential only in the target API environment.
- [ ] Approve a test recipient and HTML template.
- [ ] Verify a controlled send from the deployed function.

#### SETUP-T-034 · Firebase Cloud Messaging

- [ ] Configure the Spark project and register the intended web app.
- [ ] Enter its public web and push configuration in Admin Settings.
- [ ] Place server credentials in the matching API environment.
- [ ] Test one opted-in device and a token removal.

#### SETUP-T-035 · Bootstrap first admin

- [ ] Select the exact bootstrap host and operator identity.
- [ ] Share one-time access through an approved channel.
- [ ] Verify configured origins and Google identity before granting admin.
- [ ] Retire the setup secret and confirm setup cannot reopen.

#### SETUP-T-036 · Integration readiness flags

- [ ] Record enabled state and last verified outcome per provider.
- [ ] Test the shell while optional features are disabled.
- [ ] Enable only the capability whose prerequisites are verified.
- [ ] Record how an operator can disable it if quota or transport fails.

### Vercel and preview

#### SETUP-T-037 · Deploy API preset

- [ ] Set apps/api root, NestJS preset, Node 24, and production branch.
- [ ] Set Production startup credentials before first import deployment.
- [ ] Verify native NestJS detection and correct commit.
- [ ] Record the generated API URL and health response.

#### SETUP-T-038 · Deploy workspace preset

- [ ] Set apps/web root, Vite preset, Turbo workspace build, and dist output.
- [ ] Enable required source beyond project root.
- [ ] Configure the host-scoped API rewrite and route fallbacks.
- [ ] Verify a nested URL works with direct navigation.

#### SETUP-T-039 · Deploy admin preset

- [ ] Set apps/admin root, Vite preset, matching Turbo filter, and dist output.
- [ ] Use its own Vercel project and API host rewrite.
- [ ] Verify /manage/settings reload and unauthenticated redirect.
- [ ] Record the separate Vercel admin hostname.

#### SETUP-T-040 · Route staging

- [ ] Deploy the `main` preview branch only after initial project creation.
- [ ] Find the stable branch aliases for API, web, and admin.
- [ ] Point staging frontends to staging API and verify settings isolation.
- [ ] Test preview protection without changing production routing.

#### SETUP-T-041 · Check deployment variables

- [ ] Review API Production and Preview credentials side by side through provider metadata.
- [ ] Confirm public app settings are read dynamically from Admin Settings.
- [ ] Verify the latest production and preview deployments used the correct scope.
- [ ] Redeploy only the affected project when a startup setting changes.

#### SETUP-T-042 · Check Git deployment edges

- [ ] Trigger a small API-only staging change and inspect project builds.
- [ ] Change shared UI and inspect both frontend builds.
- [ ] Confirm deploys follow the expected branch.
- [ ] Retest the function after a cached build before depending on a custom override.

### Delivery and end-to-end hosting

#### SETUP-T-043 · Bind domains

- [ ] Add custom domains to the corresponding Vercel projects.
- [ ] Enter the exact records in Cloudflare.
- [ ] Verify origin certificates and domain ownership.
- [ ] Keep the direct project URLs for troubleshooting.

#### SETUP-T-044 · Enable secure proxy

- [ ] Enable Cloudflare proxying once Vercel verifies origin hosts.
- [ ] Set Full strict TLS and preserve the certificate validation path.
- [ ] Verify browser HTTPS on both public frontends.
- [ ] Detect and resolve redirect loops before live use.

#### SETUP-T-045 · Set cache rules

- [ ] Make only versioned public assets cache-eligible.
- [ ] Bypass API requests, SPA HTML, and the push service worker.
- [ ] Inspect repeat asset and API requests through Cloudflare.
- [ ] Check private response headers are preserved.

#### SETUP-T-046 · Configure identity on final origins

- [ ] Add public hosts to registered Google origins and approved settings.
- [ ] Update Vercel host conditions for the actual live hostnames.
- [ ] Verify separate admin and web session cookies.
- [ ] Test the initial sign-in and logout flow through Cloudflare.

#### SETUP-T-047 · Test deployment asset rollover

- [ ] Deploy a staging commit that changes a hashed chunk.
- [ ] Test an existing browser tab and a new session.
- [ ] Check fresh HTML references reachable assets.
- [ ] Verify no private browser data enters CDN cache.

#### SETUP-T-048 · Compare failure layers

- [ ] Call health directly and via both frontend rewrites.
- [ ] Check status, content type, and cache headers at each hop.
- [ ] Inspect the Vercel deployment logs with the request ID.
- [ ] Isolate DNS, TLS, routing, API, or database before repairing.

### Release and operations

#### SETUP-T-049 · Draft release record

- [ ] Record commit, project deployments, migration revision, and settings revision.
- [ ] Link staging evidence for both app hosts and the API.
- [ ] Confirm integration enablement and provider quotas.
- [ ] Name the person responsible for stopping or reversing the rollout.

#### SETUP-T-050 · Migrate and release

- [ ] Verify the intended database using non-secret metadata.
- [ ] Apply compatible migrations before code relies on them.
- [ ] Deploy affected projects and verify each independently.
- [ ] Recheck old browser clients during the transition.

#### SETUP-T-051 · Run production smoke

- [ ] Use authorized accounts and test records.
- [ ] Verify sign-in, app navigation, admin denial, and settings visibility.
- [ ] Test enabled providers within the approved traffic cap.
- [ ] Record sanitized request IDs and results.

#### SETUP-T-052 · Drill application rollback

- [ ] Find a last compatible release for each Vercel app.
- [ ] Confirm it can use the current schema.
- [ ] Roll back in staging and verify routing and authentication.
- [ ] Record conditions that require a forward fix instead.

#### SETUP-T-053 · Drill settings and CDN recovery

- [ ] Restore a staging setting using Admin Settings audit history.
- [ ] Verify the consumer reads the restored revision.
- [ ] Revert a controlled staging CDN rule problem.
- [ ] Keep the two recovery procedures independently reproducible.

#### SETUP-T-054 · Finish operator handoff

- [ ] Document current tools, commands, and known safe hostnames.
- [ ] Record release, credential, database backup, and access owners.
- [ ] Ask a second operator to reproduce the checklist.
- [ ] Archive the clean setup and deployment verification records.

### Operator command checkpoints

Run these from the repository root after the corresponding scripts and apps are in place. Use the staging or development credential for rehearsals.

```powershell
git status --short --branch
pnpm install --frozen-lockfile
pnpm exec turbo run lint typecheck test:unit build
dbmate --migrations-dir db/migrations status
curl.exe -i http://localhost:3000/api/v1/health
curl.exe -i http://localhost:5173/api/v1/health
curl.exe -i http://localhost:5174/api/v1/health
```

- [ ] Check that all three health responses represent the intended API environment and contract.
- [ ] Compare the current migration status to the target release revision before any migration write.
- [ ] When using a hosted project, repeat the same checks with its actual HTTPS URLs. Use relative frontend API paths with the configured rewrite.

## Traceability and verification strategy

Map the proposed verification IDs to actual approved requirement IDs and executable tasks before G3. These are expected outcomes. Initial evidence status is `NOT_RUN`. Record actual commands, revision, environment, exit status, sanitized evidence and outcome in `TEST_REPORT.md` using root §15.6.

| Verification | Acceptance area | Reference tasks | Environment | Expected result |
| --- | --- | --- | --- | --- |
| `SETUP-TC-001` | Repeatable workspace builds and checks | SETUP-T-007, SETUP-T-012, SETUP-T-020, SETUP-T-024 | Fresh checkout and CI | Frozen install resolves one lockfile, all affected builds succeed, and cache hits preserve correct outputs |
| `SETUP-TC-002` | Isolated database access and recovery | SETUP-T-025, SETUP-T-027, SETUP-T-028, SETUP-T-029, SETUP-T-030 | Disposable database | Runtime cannot migrate, test migrations are repeatable, and an export restores to the expected revision |
| `SETUP-TC-003` | Independent deployments and public caching | SETUP-T-037, SETUP-T-038, SETUP-T-039, SETUP-T-040, SETUP-T-044, SETUP-T-045 | Staging Vercel and Cloudflare | Health works through each host, previews stay isolated, public assets can hit cache, and private API responses bypass it |
| `SETUP-TC-004` | Safe release and recovery | SETUP-T-049, SETUP-T-050, SETUP-T-051, SETUP-T-052, SETUP-T-053, SETUP-T-054 | Staging drill and separately authorized release | Settings can be restored, a compatible rollback is proven, and ownership and test evidence are recorded |

## Failure, recovery, and closure

- Instantiate each eligible checklist task in `TASKS.md` using root §15.4. Specify ownership, inputs, prerequisites, acceptance criteria, verification IDs, failure handling and rollback. Use stable references to avoid copying status or evidence into this runbook.
- Distinguish baseline failures, regressions, blocked checks and checks that did not run. Record defects and evidence using root §§9, 12 and 15. Stop affected work at an approval, security, correctness or irreversible change boundary and escalate under §6.
- Before migrations, provider actions, deployment or recovery, check target, eligibility, authorization, and relevant backups. Verify current state before retrying an externally mutating operation. Use the recovery procedures above and root §13 to prove recovery.
- Record meaningful decisions and checkpoints in `PROGRESS.md`. At phase exit, interruptions, and handoff, put the exact next eligible action in `HANDOFF.md` along with plan revision, authorization, branch and diff, task and test IDs, evidence, and blockers. Reconcile those records against actual state before resuming under §10.
- Apply root §§16–17 for readiness, plan review, and closure. Reconcile approved requirements in `MASTER_PLAN.md`, verified architecture in `ARCHITECTURE.md`, tasks in `TASKS.md`, and test evidence in `TEST_REPORT.md`. Record G5 sign-off separately from production authorization.

## Revision history

| Revision | Change | State |
| --- | --- | --- |
| Alignment draft 1 | Linked root execution gates, phase and task IDs, evidence mapping, and recovery records to the existing technical checklists | DRAFT |
