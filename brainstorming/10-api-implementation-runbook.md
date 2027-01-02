# 10 · API Implementation Runbook

Implement one NestJS modular API backed by raw PostgreSQL. Follow the [API Rulebook](06-api-rulebook.md) and the [overall setup](09-overall-setup-runbook.md). This runbook uses suggested paths and route names to make the work executable. Settle them against any existing code before generating OpenAPI clients for [web](11-web-implementation-runbook.md) and [admin](12-admin-implementation-runbook.md).

## Plan metadata

| Field | Value |
| --- | --- |
| Runbook ID | `API-RB-01` |
| Revision and state | Alignment draft 1 · DRAFT |
| Owner, reviewer and approval date | Record in the applicable approved plan |
| Execution mode | Pending G3 |
| Targets | Local, isolated test, staging, and separately authorized production |
| Sources | [API Rulebook](06-api-rulebook.md), [folder rules](05-folder-and-file-structure-rules.md), [free-tier stack](04-final-tech-stack-free-tier.md), and the [web rulebook](07-web-rulebook.md) for shared client behavior. |

This is a project-specific planning reference under the [root RUNBOOK.md](../RUNBOOK.md). Use its templates and gates to instantiate the approved plan and task ledger. The reference IDs below identify proposed work. Match existing approval records to their exact scope and revision before executing.

## Objective, scope, and prerequisites

- **In scope** — NestJS boundaries, raw SQL, runtime settings, identity, sessions, OpenAPI, and the approved provider adapters.
- **Out of scope** — Individual tool business rules beyond the platform slice, new providers outside the chosen stack, and live sends, migrations, or production release without the applicable authorization.
- **Open prerequisites** — Confirm approved contract revisions, role model, provider readiness, settings bounds, and schema and migration compatibility before the affected work.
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

Use setup's isolated database and deployment prerequisites. Publish the approved setup, auth, and settings contracts for admin; publish projection, pagination, and runtime policy contracts for web. Complete bootstrap end to end only once the restricted admin UI is available. Use synthetic adapters in unit tests and authorized provider checks in staging.

| Phase | Milestone | Reference tasks | Exit criteria |
| --- | --- | --- | --- |
| `API-PH-00` | `API-MS-00` | API-T-001–API-T-006 | Route and access inventory ties to accepted platform requirements |
| `API-PH-01` | `API-MS-01` | API-T-007–API-T-012 | Health and safe request/error behavior work through the intended entry point |
| `API-PH-02` | `API-MS-02` | API-T-013–API-T-018 | Fresh and prior database revisions migrate with verified least privilege |
| `API-PH-03` | `API-MS-03` | API-T-019–API-T-024 | Typed revisioned settings and safe read models pass concurrency and audit checks |
| `API-PH-04` | `API-MS-04` | API-T-025–API-T-027 | First-admin setup succeeds once for the intended identity |
| `API-PH-05` | `API-MS-05` | API-T-028–API-T-036 | Session, origin, ownership and privilege boundaries pass negative tests |
| `API-PH-06` | `API-MS-06` | API-T-037–API-T-042 | Projection, cursors and client generation pass integration and drift checks |
| `API-PH-07` | `API-MS-07` | API-T-043–API-T-048 | Each enabled adapter passes its authorized staging smoke and failure checks |
| `API-PH-08` | `API-MS-08` | API-T-049–API-T-054 | Staging, compatibility, backup and recovery evidence is reviewed |

Treat earlier phase milestones and applicable cross-runbook milestones as prerequisites. If approved integration sequencing changes that order, record the explicit dependency, owner and verification step in the plan. Apply G4 to implementation phases, including those with release checks.

## Phase 0 · API-PH-00 · Review architecture and establish the first contract

- [ ] Inspect the folder guide, existing contracts, constants, SQL, tests, and admin settings requirements. Note the established methods, status codes, validation, and permission patterns before creating an endpoint.
- [ ] Confirm the public surface for setup and bootstrap, the signed-in surface for session and workspace reads, and the admin-only surface for settings, audit, and role operations. Inventory each route with owner, method, audience, cache policy, side effects, and expected error codes.
- [ ] Use the following starting route map. Keep route prefixes consistent through Vercel rewrites and check the generated types before either frontend implements calls.

| Route under `/api/v1`                                                 | Caller                            | Responsibility                                                                |
| --------------------------------------------------------------------- | --------------------------------- | ----------------------------------------------------------------------------- |
| `GET /health`                                                         | Public                            | Minimal process liveness                                                      |
| `GET /bootstrap`                                                      | Public                            | Allowlisted browser values and setup availability                             |
| `GET /setup/status`, `POST /setup/start`, `POST /setup/complete`      | Restricted setup flow             | Bootstrap first admin with an authorized, short-lived setup session           |
| `POST /auth/google`, `GET /me`, `POST /auth/logout`                   | Sign-in flow or signed-in session | Verify Google identity, expose current account context, revoke session        |
| `GET /me/workspace`                                                   | Signed-in                         | Revision, enabled catalog metadata and navigation policy scoped to the caller |
| `GET /me/favorites`, `POST /me/favorites`, `DELETE /me/favorites/:id` | Signed-in                         | Read and mutate the caller's favorites                                        |
| `GET /admin/settings`, `PATCH /admin/settings/:key`                   | Authorized admin                  | Read typed settings or save a validated, revision-checked change              |
| `GET /admin/audit`                                                    | Authorized admin                  | Read sanitized audit events by cursor                                         |

- [ ] Declare the initial response fields and OpenAPI security requirements for each route. Add future interfaces for Drive, SMTP, and FCM only when implementing their feature phases.

## Phase 1 · API-PH-01 · Scaffold NestJS and establish the HTTP boundary

- [ ] Create `apps/api` with TypeScript, `src/main.ts`, `app.module.ts`, and a package named `@dblue/api`. Add NestJS, the HTTP adapter, config validation, Swagger, `pg`, and Google verification dependencies as needed. Pin them through the pnpm lockfile.
- [ ] Add `dev`, `build`, `lint`, `typecheck`, `test:unit`, and `test:integration` scripts. Use `nest build` as the API build implementation and keep the NestJS Vercel preset entry point. Run `pnpm --filter @dblue/api dev` and confirm boot. [NestJS on Vercel](https://vercel.com/docs/frameworks/backend/nestjs)
- [ ] Set the global `/api/v1` prefix consistently with the Vercel frontend rewrites. Implement a minimal JSON liveness response. Add a readiness check only if it provides useful dependency verification, and limit public output to coarse status.
- [ ] Add request IDs and return them in a response header, use structured logs, and redact credentials, cookie headers, query secrets, provider errors, request bodies, and private content. Check the logs with a success request, a rejected request, and a controlled provider error.
- [ ] Configure the approved security headers, request body bounds, `Content-Type` handling, trusted proxy boundary, and same-origin behavior. Start with a hard transport ceiling compatible with the host and enforce the adjustable JSON body limit below it. Reject unexpected origins for writes and keep direct Vercel access subject to the same rules.
- [ ] Install a global DTO validation pipe with explicit transforms and unknown-field rejection. Add an exception filter for `application/problem+json`; map predictable database and application errors to public error codes. Ensure malformed JSON and early transport errors get a consistent response where the application controls them. [NestJS request lifecycle](https://docs.nestjs.com/faq/request-lifecycle) · [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html)

## Phase 2 · API-PH-02 · Provision SQL, migrations, and database access

- [ ] Create ordered dbmate migrations under `db/migrations` for the platform schema. Start with account identity, roles or grants, sessions, settings and revisions, setup state, audit events, and workspace records used by the first slice.
- [ ] Use separate migration and runtime roles. Verify runtime grants for specific schemas and operations. Keep production DDL out of application startup. Leave settings secret-free and use only placeholders in checked-in env examples.
- [ ] Add foreign keys, ownership columns, unique constraints for Google identity and other durable identities, and indexes needed for session lookups and cursor order. Use explicit bounded text sizes and timestamps in UTC. Record the chosen ID representation in the contract.
- [ ] From the repository root, load the direct development `DATABASE_URL` through a secure source and run `dbmate --migrations-dir db/migrations status` then `dbmate --migrations-dir db/migrations up`. Repeat `status` and verify the expected revision. Test a clean migration and a compatible upgrade path. [dbmate](https://github.com/amacneil/dbmate)
- [ ] Create a small reusable `pg` pool per warm function instance. Point it to the pooled Neon URL and enforce connection and statement deadlines. Expose a transaction helper that checks out one client, commits or rolls back, and releases in `finally`. Never hold a transaction open while waiting for a provider response. [Neon pooling](https://neon.com/docs/connect/connection-pooling) · [node-postgres transactions](https://node-postgres.com/features/transactions)
- [ ] Give feature repositories ownership of their SQL. Qualify schema and table names. Parameterize values and allowlist dynamic columns and sort expressions. Check for one query per list item and avoid returning row structures directly from controllers. [node-postgres queries](https://node-postgres.com/features/queries)

## Phase 3 · API-PH-03 · Build Admin Settings and runtime configuration

- [ ] Define a typed registry by module, with stable `UPPER_SNAKE_CASE` identifiers, descriptions, value schemas, visibility, and seeded defaults. Cover identity origins and public IDs, security/rate limits, list sizes and JSON limits, workspace flags, queue concurrency, cache policies, and notification options.
- [ ] Model an explicit revision for edits. Validate type, range, allowed enum values, and cross-setting constraints in the API. For example, ensure the default list batch is within its maximum and freshness fits within retention for unused queries.
- [ ] Implement one settings service for reads. Cache a bounded revisioned snapshot per warm instance. On a successful write, invalidate the local snapshot and make the new revision visible to other instances within the documented window. Use current policy for security-sensitive checks and protect those operations during storage outages.
- [ ] Implement admin list and update endpoints with specific permissions. Use atomic expected-revision writes and audit the actor, key, old and new approved values, time, result, and revision. Return a conflict for stale edits. Use the same validation and audit path for restoring a prior value.
- [ ] Build two read models. Expose only sign-in essentials before authentication. Expose navigation, enabled tool IDs, and public browser policy scoped to the signed-in caller after authentication. Include revision metadata. Never return server secrets, internal setup state, or the entire settings registry to a general browser endpoint.
- [ ] Keep server environment values limited to credentials and startup inputs. Verify rate limits and other adjustable values change through the admin API without deployment. Test changed settings on at least two separate API invocations under staging.

## Phase 4 · API-PH-04 · Implement first-admin bootstrap

- [ ] Use the one-time server-side bootstrap secret only when the installation is uninitialized. Make the status endpoint expose minimal state. Rate-limit setup and keep the secret out of URLs, logs, bundles, and query keys.
- [ ] Require proof of the bootstrap secret to open a short-lived, restricted setup session. Bind it to the intended admin origin. Accept initial public Google client IDs and approved origins only within this authorized flow.
- [ ] Verify the first administrator's Google sign-in before granting admin access. Bind the verified Google `sub` to the proposed administrator. Complete setup in one transaction that persists settings, grants the role, records an audit entry, and consumes the setup state. Rotate from the setup session to a normal admin session.
- [ ] Reject expired, reused, mismatched-origin, and concurrent setup attempts. If setup is interrupted, allow a valid restart while the installation remains uninitialized. Remove the bootstrap secret after success and verify the setup route cannot reopen even if an old request is replayed.

## Phase 5 · API-PH-05 · Implement identity, sessions, and authorization

- [ ] Implement Google Identity Services credential verification with `google-auth-library`. Verify signature, issuer, allowed audience, expiry, and flow-appropriate CSRF and sign-in binding. Match accounts by the verified Google `sub`. Never accept an identity or role assigned by the browser. [Google token verification](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)
- [ ] Generate opaque session IDs with established platform APIs and store only their digest with expiry and user reference. Set a host-only `__Host-` cookie with `Secure`, `HttpOnly`, `SameSite=Lax`, and `Path=/` in deployed HTTPS environments. Test the two frontend origins separately. Use a dedicated local development path or local HTTPS when browser cookie behavior differs.
- [ ] Implement idle and absolute expiry, logout invalidation, session rotation on sign-in or privilege change, and revocation for disabled accounts. Ensure the session response includes only required profile and permission fields.
- [ ] Provide the session-bound CSRF token through the agreed session contract. Validate it and the exact origin on cookie-authenticated writes. Protect login and setup with their own flow-appropriate anti-CSRF controls. Keep general browser access same-origin through rewrites. [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) · [OWASP CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [ ] Default to authenticated routes. Apply action guards and check record ownership or membership in the owning service/repository. Test route-level, record-level, nested-ID, field-level, and bulk access. Keep admin actions protected even if the workspace UI hides their controls.
- [ ] Implement bounded shared rate limits for sensitive routes and provider usage, using server-side counters that work across function instances. Validate all configured thresholds. Treat Cloudflare and Vercel rules as edge filtering and keep application enforcement on the API.

## Phase 6 · API-PH-06 · Implement the first data routes and generated client

- [ ] Implement favorites or another agreed platform-owned sample with controller, service, repository, DTOs, and integration tests. Use session-derived ownership in every query.
- [ ] Document the endpoint's field allowlist and minimal default projection. Map public fields to fixed SQL expressions. Build `SELECT` from the approved subset, and strip internal cursor fields before returning each record. Reject unauthorized fields and excessive shapes without revealing hidden data.
- [ ] Implement stable cursor ordering with an ID tie-breaker. Bind the cursor to its route and active filters and sort. Fetch one extra row to calculate `nextCursor`. Return `null` at the end. Test empty lists, ties, invalid cursor data, and a final partial batch.
- [ ] Use transactions, unique constraints, and atomic updates for concurrent mutations. Add scoped `Idempotency-Key` handling only to retryable operations where duplicates matter. Store the request fingerprint and committed result together. Test two overlapping requests and reuse of the same key with different input.
- [ ] Generate OpenAPI from the NestJS modules. Commit or regenerate artifacts according to the folder guide. Emit client types into `packages/api-client`, add a CI drift check, and agree on backward-compatible rollout when the frontends deploy independently. [OpenAPI](https://spec.openapis.org/oas/latest.html)

## Phase 7 · API-PH-07 · Add provider adapters

| Integration              | Build and verify                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Google Drive             | Accept file references and verify metadata and authorized access through Drive before linking to a platform record. Treat file content transfer as browser-to-Drive. Keep short-lived credentials out of logs and storage. Validate ownership, file limits, and authorized unlink operations. Return clear errors for deleted files, revoked access, and quota limits. [Drive uploads](https://developers.google.com/workspace/drive/api/guides/manage-uploads)                                 |
| Gmail SMTP               | Implement one Nodemailer adapter with secure SMTP, explicit timeouts, and an authorized Gmail account. Package trusted `.html` templates with the function and verify the deployed bundle finds them. Escape dynamic values and send only the rendered HTML in the message body. Authorize recipient and template selection, cap sends, await each send inside the shared job runner, and record its outcome. [SMTP on Vercel](https://vercel.com/kb/guide/sending-emails-from-an-application-on-vercel) |
| Firebase Cloud Messaging | Validate registration and removal of browser tokens within the signed-in account. Send from the Firebase Admin SDK with approved templates and safe preview copy. Remove invalid tokens and keep detailed provider errors out of the client response. Test opted-out and revoked devices. [FCM web setup](https://firebase.google.com/docs/cloud-messaging/web/get-started)                                                                                                                     |

- [ ] Set provider deadlines within the shared job runner's execution budget. Record ambiguous delivery outcomes and retry only when safe. Enable scheduled delivery only after the trigger, claim, and recovery paths are verified.

### One scheduled trigger for all API jobs

**Mandatory for current and future background jobs.** Each environment uses one scheduler to invoke one shared job runner. Start with a daily trigger at **12:00 AM in the time zone selected in Admin Settings**. The scheduler supplies the scheduled occurrence. The NestJS runner decides which jobs are enabled and due, then invokes their registered methods. Apply this pattern on Vercel, a VPS, or AWS by changing the scheduler adapter while keeping the runner and job methods portable.

```mermaid
flowchart LR
  Admin["Admin Settings<br/>time, time zone, job policy"] --> Adapter["One scheduler"]
  Adapter --> Trigger["Authenticated trigger"]
  Trigger --> Runner["NestJS runner<br/>validate, claim, plan"]
  Runner --> Prepare["Generate due reminders and digests"]
  Prepare --> Deliver["Deliver queued email and push"]
  Runner --> Cleanup["Run independent maintenance"]
  Deliver --> Results["PostgreSQL run results and checkpoints"]
  Cleanup --> Results
```

- [ ] Manage schedule time, IANA time zone, pause state, per-job enablement and eligibility, batch sizes, concurrency, retry policy, and runtime budgets in **Admin → Settings → Scheduled jobs**. Use revision checks and audit entries. Keep credentials in server-side secret storage. Show the requested schedule and the effective next run separately until the scheduler confirms a change. Keep the previous effective schedule visible if syncing fails.
- [ ] Register job keys, handler functions, and valid dependencies in code. Add new work as an ordinary NestJS service method. The runner starts eligible independent jobs with bounded concurrency and starts dependent jobs after their prerequisites succeed. For example, prepare due notifications before delivering them. User requests can record events or write in-app state as part of their normal transaction. All background delivery, retries, cleanup, and reminders enter through the shared trigger.
- [ ] Authenticate the trigger at the adapter boundary and reject untrusted or stale requests. Validate the scheduled occurrence and active configuration. Use durable PostgreSQL run records, unique job and work-item keys, and expiring claims to prevent overlapping execution and duplicate effects. Keep locks short and release them before external provider calls.
- [ ] Cap the work a run can claim and record success, skip, failure, and remaining work per job. Keep unfinished work and safely retryable items eligible for the next shared trigger. Continue unrelated jobs when a single job fails. Show run history, last successful run, backlog, and failures in Admin.
- [ ] For the hosted deployment, verify that the Vercel project supports one dynamically managed Vercel Schedule. Its queue target carries the trigger to the runner. PostgreSQL remains the source of job and retry state. Update the single schedule through the adapter when Admin saves a new time. Hobby Vercel Schedules uses a 15-minute jitter window. Legacy Hobby Cron is once daily and may run anytime in the scheduled hour. If dynamic scheduling is unavailable in the target project, show that the requested change is pending until the adapter can apply it. [Vercel schedule targets](https://vercel.com/docs/schedules) · [Schedules limits](https://vercel.com/docs/schedules/limits) · [Legacy Cron timing](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs#cron-jobs-accuracy)
- [ ] Test the same trigger contract locally and in preview. Cover a repeated or overlapping trigger, changed time or time zone, missed runs, dependency failures, exhausted runtime budget, and recovery on the next occurrence. Verify that switching scheduler adapters preserves the database run ledger and invokes the same handler methods.

## Phase 8 · API-PH-08 · Verify, deploy, and operate

- [ ] Run unit tests for validators, permissions, projections, cursor and idempotency behavior, audit diffs, and provider error mapping. Run integration tests against isolated PostgreSQL, including role revocation, transaction rollback, concurrent settings writes, normal and revoked sessions, and account isolation.
- [ ] Verify test doubles only replace external I/O. Use consenting test accounts in staging to verify Google sign-in, actual SMTP delivery, one FCM device, and a private Drive reference. Check API errors and logs after each failure case.
- [ ] Deploy the API through the Vercel NestJS preset using the environment-specific runtime credential. Apply migrations ahead of code that depends on them. Verify health directly and through both frontend rewrites, headers for private responses, a permitted request, and a denied request.
- [ ] Check latency, errors, connection pressure, provider quotas, and Vercel function budgets after rollout. Inspect logs by request ID. If an API deployment fails, compare its code and contract revisions to the deployed schema and other applications before rolling back.
- [ ] Save a small acceptance record with the migration revision, contract version, staging test result, and failure paths exercised. The API phase is complete when both frontends can consume generated contracts and an admin settings update is validated, audited, and visible at runtime.

## Acceptance Cases for Endpoint Review

| Case                          | Fixture and check                                                                                                                                                                                                                                  |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session isolation             | Create two users. Use the first user to read and change their own record, then repeat with the second user's record ID. Also test an expired cookie, logout, and a removed role. Verify the appropriate `401`, `403`, or privacy-preserving `404`. |
| Field projection              | Seed private and public columns. Request only `name,date,status`, assert that item keys match those selections, and verify the repository projects the selected SQL columns. Ask for an unsupported field and confirm rejection.                   |
| Cursor behavior               | Seed equal sort values and more than two batches. Compare concatenated IDs across pages, then test altered filters with the earlier cursor and an empty final result. Verify the final cursor is `null`.                                           |
| Write retry                   | Send concurrent scoped requests with one idempotency key. Verify there is one committed state change. Repeat the request with the same input, then use the key with different input and verify the conflict.                                       |
| Admin setting revision        | Start two edits at the same revision. Save one and confirm the other conflicts. Verify the old and new values in the authorized audit view and confirm the server still applies the winning value after a fresh invocation.                        |
| SQL and provider failure      | Exercise a database timeout, a provider timeout, and a connection failure separately. Verify transaction cleanup, safe public errors, useful request IDs, and a successful later request.                                                          |
| Bootstrap contract            | Start with a clean isolated database, complete bootstrap, and check a later start and concurrent completion are denied. Verify both frontend read models expose only their documented values.                                                      |
| Vercel and free-tier behavior | Run one controlled preview test through each rewrite, check body-size rejection within configured bounds, and compare request durations to the platform budget. Check that provider test traffic stays within the approved quota.                  |

## Detailed Execution Checklist

Use these checklists while performing the phases above. Track execution status and verification in the canonical records after the plan is approved.

### Scope and contract

#### API-T-001 · Route inventory

- [ ] List public, signed-in, and admin routes.
- [ ] Record methods, cache policies, and side effects.
- [ ] Confirm prefixes map through both frontend rewrites.
- [ ] Identify the module and permission owner for each path.

#### API-T-002 · Dependency boundary

- [ ] Identify the service that owns each resource.
- [ ] Draw controller-to-service-to-repository calls.
- [ ] Use adapters at Google, Gmail, and Firebase boundaries.
- [ ] Check no controller reads another feature's tables directly.

#### API-T-003 · Status and error shape

- [ ] Use shared problem response fields and stable error codes.
- [ ] Define missing session, denied access, conflict, and unavailable outcomes.
- [ ] Separate internal exception context from public messages.
- [ ] Test at least one failure through the deployed rewrite.

#### API-T-004 · Contract sample

- [ ] Write success and error examples with synthetic records.
- [ ] Specify nullable versus omitted fields deliberately.
- [ ] Document cache headers, content types, and limits.
- [ ] Generate both clients after the route shapes are settled.

#### API-T-005 · Public route allowlist

- [ ] Mark health, bootstrap, setup, and sign-in explicitly.
- [ ] Review metadata and headers each route can expose.
- [ ] Ensure all newly added routes start behind the intended guard.
- [ ] Test that a protected route rejects an anonymous call.

#### API-T-006 · Compatibility review

- [ ] Compare new OpenAPI output with the prior contract.
- [ ] Find renamed properties, enum removals, and status changes.
- [ ] Preserve supported old clients during rollout.
- [ ] Record the introduction and removal sequence for breaking changes.

### Process and HTTP boundary

#### API-T-007 · Native function entrypoint

- [ ] Keep Nest bootstrap in src/main.ts and the supported Vercel preset.
- [ ] Run development mode and the production build locally.
- [ ] Check Vercel detects the expected function on preview.
- [ ] Confirm the cached and uncached build variants serve health.

#### API-T-008 · Runtime configuration reader

- [ ] Load startup credentials only inside the API.
- [ ] Validate required inputs and report safe startup errors.
- [ ] Keep optional provider failures scoped to their adapters.
- [ ] Test missing credentials without printing their values.

#### API-T-009 · Health and readiness

- [ ] Define a minimal liveness response that reveals no platform secrets.
- [ ] Keep dependency probing bounded if readiness is added.
- [ ] Classify inactive optional providers independently of API health.
- [ ] Test the health routes directly and through web and admin.

#### API-T-010 · Request correlation

- [ ] Generate or accept only appropriately validated request IDs.
- [ ] Expose the agreed response header.
- [ ] Log route template, status, duration, and safe failure code.
- [ ] Verify the same ID can be found server-side through a proxied request.

#### API-T-011 · Transport body policy

- [ ] Set an adapter-level hard ceiling below hosting constraints.
- [ ] Enforce the current Admin Settings payload policy where applicable.
- [ ] Reject unsupported media types and oversized bodies consistently.
- [ ] Test boundaries for malformed JSON and partial network failure.

#### API-T-012 · Edge and cache headers

- [ ] Return private no-store for session and protected outputs.
- [ ] Check cache behavior for sign-in errors and success responses.
- [ ] Apply application authorization even to direct deployment URLs.
- [ ] Verify CDN behavior against a deployed protected route.

### SQL and resource ownership

#### API-T-013 · Migrate from clean state

- [ ] Create an empty isolated database.
- [ ] Apply reviewed migrations in filename order.
- [ ] Verify schemas, indexes, constraints, and expected defaults.
- [ ] Retry migration execution and verify nothing is reapplied.

#### API-T-014 · Migrate from prior state

- [ ] Load a prior supported revision with synthetic records.
- [ ] Apply the next SQL scripts.
- [ ] Inspect changed constraints and preservation of old rows.
- [ ] Run the prior app version against the transitional schema.

#### API-T-015 · Separate credentials

- [ ] Use separate pooled runtime and direct migration inputs.
- [ ] Verify credential scopes with non-sensitive identity checks.
- [ ] Confirm runtime cannot alter persistent schema objects.
- [ ] Check credentials are never made available to browser projects.

#### API-T-016 · Connection boundaries

- [ ] Create one bounded pool per warm function instance.
- [ ] Set connection and query deadlines.
- [ ] Release clients on success, error, and timeout.
- [ ] Load test with capped synthetic traffic and inspect pool pressure.

#### API-T-017 · Transaction helper

- [ ] Acquire a client for the entire unit of work.
- [ ] Commit only after all relevant writes succeed.
- [ ] Roll back and release on a failing write.
- [ ] Verify another request uses the pool normally after rollback.

#### API-T-018 · SQL safety

- [ ] Parameterize every caller-controlled SQL value.
- [ ] Map allowed fields and order keys to fixed expressions.
- [ ] Keep repository access scoped to server-derived ownership.
- [ ] Verify sensitive columns are absent from response DTOs.

### Settings registry and governance

#### API-T-019 · Define a key

- [ ] Name it with the canonical UPPER_SNAKE_CASE identifier.
- [ ] Record owner, type, default, visibility, range, and description.
- [ ] Define whether it must take effect immediately or after a safe window.
- [ ] Add the key to the authorized admin contract and consumer tests.

#### API-T-020 · Seed defaults

- [ ] Define defaults for JSON limits, list batch sizes, cache policies, and queue concurrency.
- [ ] Store editable values via the typed settings registry.
- [ ] Set defensible bounds independent of provider uptime.
- [ ] Verify an empty installation has safe usable policy before first sign-in.

#### API-T-021 · Implement settings reads

- [ ] Expose public bootstrap fields through explicit DTOs.
- [ ] Scope browser policy and navigation to the signed-in caller.
- [ ] Return a revision for consumers to compare.
- [ ] Check unauthorized endpoints do not reveal the admin registry.

#### API-T-022 · Implement compare-and-set

- [ ] Require the expected revision on write.
- [ ] Validate types and cross-key relations before committing.
- [ ] Apply revision and audit record in the same transaction.
- [ ] Verify concurrent edits produce one accepted change and one conflict.

#### API-T-023 · Policy propagation

- [ ] Cache only a bounded snapshot where delayed refresh is acceptable.
- [ ] Invalidate local state after a commit and refresh other instances within policy.
- [ ] Use current state for privileged security decisions.
- [ ] Test a write on one invocation followed by reads on separate invocations.

#### API-T-024 · Settings restore

- [ ] Read a previously approved value from authorized audit history.
- [ ] Validate it against current settings schema rules.
- [ ] Apply it using the checked current revision.
- [ ] Verify the restoration records a new audit event.

### Setup, sessions, and identity

#### API-T-025 · Bootstrap eligibility

- [ ] Check installation state in the database.
- [ ] Expose a minimal setup status contract.
- [ ] Rate-limit setup endpoints separately from normal sign-in.
- [ ] Verify initialized installations cannot restart setup.

#### API-T-026 · Bootstrap secret handling

- [ ] Accept the one-time secret only on the authorized setup request.
- [ ] Keep it out of request URLs, logs, and debug output.
- [ ] Issue a narrowly scoped short-lived setup session.
- [ ] Test expired, invalid, and reused authorization states.

#### API-T-027 · Bind first administrator

- [ ] Verify the Google identity and exact configured client audience.
- [ ] Link the designated user by the verified subject.
- [ ] Consume setup state and grant initial role within one transaction.
- [ ] Confirm the initial administrator can access normal admin routes afterward.

#### API-T-028 · Normal Google sign-in

- [ ] Verify issuer, signature, audience, expiry, and flow binding.
- [ ] Upsert identity by provider subject and derive platform permissions server-side.
- [ ] Return only the browser's required account fields.
- [ ] Test wrong audience, expired proof, and account reuse.

#### API-T-029 · Session lifecycle

- [ ] Issue an opaque host-only secure session and store its digest.
- [ ] Enforce idle and absolute expiration.
- [ ] Rotate or revoke after privilege change, logout, and disablement.
- [ ] Confirm web and admin each retain their own host session boundary.

#### API-T-030 · CSRF and origins

- [ ] Identify the browser write routes requiring session CSRF.
- [ ] Return a scoped token through the appropriate authenticated contract.
- [ ] Check exact approved origins and verify the token on writes.
- [ ] Test normal same-origin operation and invalid requests through both hosts.

### Authorization, limits, and auditing

#### API-T-031 · Role and capability checks

- [ ] Separate signed-in access from privileged role capabilities.
- [ ] Check the current grants before admin actions.
- [ ] Test ordinary users and minimally privileged operators.
- [ ] Confirm UI visibility is never treated as authorization proof.

#### API-T-032 · Ownership in lists

- [ ] Derive the caller ID from the session.
- [ ] Apply ownership filters directly in the SQL query.
- [ ] Avoid loading another owner's rows for later application-side filtering.
- [ ] Exercise two accounts with identical record IDs or comparable fixtures.

#### API-T-033 · Ownership in mutations

- [ ] Check authorized access to every parent and child ID involved.
- [ ] Wrap write and evidence in the appropriate transaction.
- [ ] Handle resources deleted between read and write.
- [ ] Return safe missing-record or denied outcomes.

#### API-T-034 · Shared rate controls

- [ ] Plan counters that remain correct across warm function instances.
- [ ] Use admin-configured limits within a bounded validated range.
- [ ] Throttle sign-in, setup, notification, and other sensitive actions separately where needed.
- [ ] Use staging fixtures to confirm 429 responses and appropriate retry signaling.

#### API-T-035 · Audit event integrity

- [ ] Record actor, action, scoped target, time, and outcome.
- [ ] Include safe before and after values for settings changes.
- [ ] Restrict reading audit details and handle deleted actors gracefully.
- [ ] Verify an update without the required audit record is rejected or rolled back.

#### API-T-036 · Response privacy

- [ ] Project safe fields into explicit response DTOs.
- [ ] Redact provider failure descriptions and stack traces.
- [ ] Return no-store for protected errors and data.
- [ ] Review test logs and generated examples for secrets or real account identifiers.

### List and mutation behavior

#### API-T-037 · List field parser

- [ ] Parse the comma-separated list and normalize equivalent requests.
- [ ] Apply a documented minimal projection when fields are omitted.
- [ ] Reject unsupported or disallowed public field names.
- [ ] Verify response keys match the selected projection.

#### API-T-038 · SQL projection builder

- [ ] Use a controlled column map by endpoint.
- [ ] Append cursor ordering columns to internal rows only when needed.
- [ ] Keep owner and permission predicates in the same query.
- [ ] Strip internal columns before response serialization.

#### API-T-039 · Cursor generation

- [ ] Choose stable sorting with an ID tie breaker.
- [ ] Bind the cursor to the appropriate filter and sort scope.
- [ ] Fetch one extra row to decide whether a next cursor exists.
- [ ] Return null at the end and test tied values and partial batches.

#### API-T-040 · Cursor consumption

- [ ] Validate format and version before running SQL.
- [ ] Reject cursor input incompatible with filters or sort.
- [ ] Repeat permission checks and size caps for every batch.
- [ ] Test concurrent inserts and verify the ordering contract stays predictable.

#### API-T-041 · Idempotent writes

- [ ] Scope the retry key to actor and operation.
- [ ] Record a normalized request fingerprint and committed outcome.
- [ ] Reject reuse with different input and avoid duplicate side effects.
- [ ] Test simultaneous submissions with matching and conflicting keys.

#### API-T-042 · Contract generation

- [ ] Emit OpenAPI from real controllers and DTOs.
- [ ] Validate generated fields and operation identifiers.
- [ ] Generate and build both frontend clients.
- [ ] Run the contract drift check from a clean state.

### External providers and failure paths

#### API-T-043 · Drive link verification

- [ ] Verify current app account can mutate the platform record.
- [ ] Validate file access and needed metadata using the supported scoped Drive path.
- [ ] Store a file reference tied to its platform owner.
- [ ] Cover revoked consent, missing file, and unlink without deleting bytes.

#### API-T-044 · HTML-only mail

- [ ] Render approved checked-in HTML templates on the server.
- [ ] Escape interpolated values and omit a plain-text body.
- [ ] Validate and authorize the recipient and template selection.
- [ ] Inspect a controlled delivered message and verify it renders the HTML.

#### API-T-045 · SMTP failure handling

- [ ] Configure the authorized sender and bounded deadlines.
- [ ] Await send completion within the shared runner's deadline and persist the result for the next trigger.
- [ ] Record ambiguous provider results without retrying blindly.
- [ ] Test quota and authentication failures with controlled fixtures.

#### API-T-046 · FCM device registration

- [ ] Associate each device token with its authenticated account.
- [ ] Add registration removal and logout handling.
- [ ] Remove invalid tokens when FCM reports them.
- [ ] Verify a different account cannot register or remove the other account's token.

#### API-T-047 · FCM send policy

- [ ] Enforce the enabled state and authorized recipient scope.
- [ ] Use approved templates that keep private content out of previews.
- [ ] Apply provider and per-caller limits.
- [ ] Verify a single test send and the denied path in staging.

#### API-T-048 · Provider circuit behavior

- [ ] Set dependency deadlines below the request deadlines.
- [ ] Use only bounded, justified retries.
- [ ] Degrade one optional integration without taking down health or settings.
- [ ] Test timeout followed by a healthy request.

### Production verification and recovery

#### API-T-049 · Fresh verification

- [ ] Run unit tests for settings and guards.
- [ ] Run SQL integration tests against the approved test database.
- [ ] Regenerate the client and exercise both frontends in staging.
- [ ] Record exact API and migration revisions with the verification results.

#### API-T-050 · Quota and performance review

- [ ] Inspect normal request duration and error rates.
- [ ] Check the connection pool and slow list or settings queries.
- [ ] Validate response size and function budget boundaries.
- [ ] Record observations before tuning or expanding the free-tier rollout.

#### API-T-051 · Release migration order

- [ ] Read production migration status using a direct approved connection.
- [ ] Apply additive compatible SQL before deploying dependents.
- [ ] Validate health and one protected request after each API change.
- [ ] Keep a known compatible application version for rollback.

#### API-T-052 · Deployed security smoke

- [ ] Test an anonymous request, permitted operation, and one denied admin operation.
- [ ] Verify private cache policy through both frontend hostnames.
- [ ] Exercise logout and inspect the expected refusal after revocation.
- [ ] Confirm logs contain request IDs and no authentication material.

#### API-T-053 · Restore a safe policy

- [ ] Select a prior authorized settings value in staging.
- [ ] Use the admin restore operation with the current expected revision.
- [ ] Read the result on a new API invocation and confirm audit evidence.
- [ ] Record the sequence for operational handoff.

#### API-T-054 · Classify and recover failures

- [ ] Distinguish application, database, provider, and Vercel failures using safe logs.
- [ ] Pause unsafe retries if an outcome is unknown.
- [ ] Roll back only compatible releases or apply a reviewed forward fix.
- [ ] Record symptom, cause, resolution, and a verified recovery request.

### Request probes for local and staging verification

Execute these against the intended environment after scaffolding the matching routes. Run authenticated cases in a controlled browser session or an authorized integration test so cookies and CSRF values stay out of shell history.

```powershell
curl.exe -i http://localhost:3000/api/v1/health
curl.exe -i http://localhost:5173/api/v1/bootstrap
curl.exe -i http://localhost:5174/api/v1/me
pnpm --filter @dblue/api test:integration
```

- [ ] Expect health to succeed, bootstrap to contain only explicitly public fields, and the unauthenticated session request to be denied. Check response type and request ID through the rewrites.
- [ ] Repeat the session check while signed in as the synthetic user and verify that the response has private cache headers.
- [ ] Run the validated field, cursor, permission, and revision cases with isolated fixtures and retain sanitized assertions instead of raw HTTP traces.

## Traceability and verification strategy

Map the proposed verification IDs to actual approved requirement IDs and executable tasks before G3. These are expected outcomes. Initial evidence status is `NOT_RUN`. Record actual commands, revision, environment, exit status, sanitized evidence and outcome in `TEST_REPORT.md` using root §15.6.

| Verification | Acceptance area | Reference tasks | Environment | Expected result |
| --- | --- | --- | --- | --- |
| `API-TC-001` | Raw SQL permissions and migration compatibility | API-T-013, API-T-014, API-T-015, API-T-016, API-T-017, API-T-018 | Isolated PostgreSQL | Clean and prior revisions apply, privileges are scoped, and rollback releases connections |
| `API-TC-002` | Settings revision and safe read models | API-T-019, API-T-020, API-T-021, API-T-022, API-T-023, API-T-024 | Two staging invocations | One concurrent writer wins, stale edits conflict, restore adds audit history, and public fields exclude secrets |
| `API-TC-003` | Setup, sessions and authorization | API-T-025, API-T-026, API-T-027, API-T-028, API-T-029, API-T-030, API-T-031, API-T-032, API-T-033 | API integration and staging browser | Setup cannot reopen, unauthorized identities are denied, CSRF rejects invalid writes, and other accounts cannot access records |
| `API-TC-004` | Field projection, cursors and generated contract | API-T-037, API-T-038, API-T-039, API-T-040, API-T-041, API-T-042 | Synthetic PostgreSQL fixtures and CI | Returned data matches approved fields, listing reaches null, duplicate actions remain safe, and client output agrees with OpenAPI |
| `API-TC-005` | Provider and deployment resilience | API-T-043, API-T-044, API-T-045, API-T-046, API-T-047, API-T-048, API-T-049, API-T-052, API-T-054 | Authorized staging test | Approved provider operations and negative paths produce bounded outcomes, private headers, and sanitized request evidence |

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
