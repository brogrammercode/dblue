# Notifications, Inbox, and Chat Implementation Runbook

## Metadata

| Field | Value |
| --- | --- |
| Execution plan | `DBL-NIC-R1` |
| Requirement set | `DBL-REQ-015` · Notifications, Inbox, and Chat |
| Architecture | `NOTIFICATIONS-01`, `CHAT-INBOX-01`, and the API single-trigger rule |
| Plan owner | Repository owner |
| Plan approval | G1, G2, and G3 owner-approved on 2027-01-02 |
| Execution mode | Autonomous local implementation |
| Environments | Isolated local Docker PostgreSQL, Windows browser development, later Vercel Preview and Neon |
| Production actions | Separate release authorization |
| Canonical status | [Master plan](../MASTER_PLAN.md), [task ledger](../TASKS.md), [handoff](../HANDOFF.md), [test report](../TEST_REPORT.md) |

This combined runbook applies the [root execution standard](../RUNBOOK.md). Phase and test IDs below identify this feature. Record progress and actual results in the canonical documents. Check the [notification architecture](19-notification-module-architecture.md), [chat architecture](20-chat-module-architecture.md), [API rulebook](06-api-rulebook.md), [Web rulebook](07-web-rulebook.md), [design system](08-design-system.md), and [single-trigger rule](10-api-implementation-runbook.md#one-scheduled-trigger-for-all-api-jobs) before changing their respective surfaces.

## 1. Objective and acceptance

| Requirement | Expected result |
| --- | --- |
| NIC-R01 · Single scheduler | One authenticated trigger starts the shared job runner. Admin selects the configured daily time and IANA time zone. The default is midnight. Modules register handlers and dependencies. |
| NIC-R02 · Delivery | The in-app Inbox shows authorized activity. Gmail sends complete HTML-only templates. Firebase push is opt-in, uses a generic preview, and opens a protected app destination. |
| NIC-R03 · Tracker events | Track access grant, restoration and removal, archive and restore, reminders, and summaries according to the approved event catalogue. User-owned progress respects private days and months. |
| NIC-R04 · Single Inbox | One dock above Profile in Web. Up to three types, two items per type, independent View more links, scoped unread counts, and a full Inbox. |
| NIC-R05 · Chat | Plain-text 1:1 conversations between current members of the same tracker. A Chat row opens one floating conversation panel. Expand, restore, and mobile modes preserve thread state. |
| NIC-R06 · Access and settings | Admin owns adjustable operational settings. Users own their communication preferences. Account and resource authorization is rechecked at read, send, and link navigation. |
| NIC-R07 · Recovery and evidence | Duplicate triggers, repeated sends, interrupted runs, invalid registrations, and provider faults follow durable recovery paths. Local checks are separate from live provider checks. |

### Included

- Shared NestJS scheduled-job kernel, PostgreSQL run history and outbox, and a replaceable Vercel trigger adapter.
- Typed tracker and chat events, a durable recipient Inbox, optional Gmail and FCM delivery, and safe retries.
- Shared Inbox projection, disclosure UI, full feed, tracker-scoped chat, and browser polling.
- Admin settings, write-only provider configuration, and metadata-only operational visibility.
- API contracts, database migrations, regression coverage, accessibility, staged release and recovery procedures.

### Execution boundaries

- Evaluate group chat, file attachments, moderation workflow, message editing and deletion, read receipts exposed to the peer, and cross-tracker chat under separate feature scope.
- Keep fallback chat freshness on bounded HTTPS polling. FCM acts as a notification and refresh signal.
- Assess a live scheduler adapter against target-project capabilities, free-tier limits, and verified identity before enabling it.
- Do live sends only with a consenting recipient and explicitly approved staging credentials and origins.
- Run production schema changes, scheduler activation, or deployment only after a separate release approval.

## 2. Architecture at a glance

```mermaid
flowchart LR
  Settings["Admin Settings"] --> Adapter["One configured scheduler"]
  Adapter --> Gate["Authenticated trigger adapter"]
  Gate --> Runner["NestJS job runner"]
  Runner --> Reminders["Prepare due reminders and digests"]
  Reminders --> Delivery["Dispatch eligible email and push"]
  Runner --> Maintenance["Independent maintenance handlers"]
  Tracker["Tracker mutations"] --> Events[("PostgreSQL outbox")]
  Chat["Chat messages"] --> Events
  Events --> Delivery
  Tracker --> Inbox[("Recipient Inbox and chat read state")]
  Chat --> Inbox
  Inbox --> API["Authenticated Inbox summary and feed"]
  API --> Web["Web dock, full Inbox, floating chat"]
  Delivery --> Gmail["Gmail SMTP HTML"]
  Delivery --> FCM["Firebase Cloud Messaging"]
```

```mermaid
flowchart TD
  P00["P00 · Baseline and approvals"] --> P01["P01 · Settings and contract inventory"]
  P01 --> P02["P02 · Scheduler kernel"]
  P02 --> P03["P03 · Notification storage and policy"]
  P03 --> P04["P04 · Tracker events"]
  P03 --> P05["P05 · Gmail and FCM"]
  P01 --> P06["P06 · Chat data and authorization"]
  P03 --> P07["P07 · Unified Inbox contract"]
  P06 --> P07
  P07 --> P08["P08 · Inbox Web"]
  P06 --> P09["P09 · Floating chat Web"]
  P08 --> P09
  P02 --> P10["P10 · Admin and operations"]
  P05 --> P10
  P04 --> P11["P11 · Local and preview verification"]
  P09 --> P11
  P10 --> P11
  P11 --> P12["P12 · Authorized release and recovery"]
```

## 3. Prerequisites and ownership

| Area | Existing entry point | Working rule |
| --- | --- | --- |
| Package manager | Root `package.json`, `pnpm-workspace.yaml`, `turbo.json` | Use Node 24 and the repository-pinned pnpm. Keep dependency additions narrow and review lockfile changes. |
| Server | `apps/api/src/app.module.ts`, `apps/api/src/modules/` | Reuse NestJS guards, problem responses, settings revision control, database abstraction, and structured logging. |
| Data | `db/migrations/` | Use ordered dbmate migrations and parameterized PostgreSQL. Inspect the newest migration before choosing a version. |
| Client contract | `apps/api/scripts/generate-contract.cjs`, `packages/api-client/` | Rebuild the API before generation. Compare generated files with the approved contract. |
| Web shell | `apps/web/src/app/App.tsx`, `packages/ui/src/components/workspace-shell.tsx` | Mount one Inbox above Profile. Preserve shared shell behavior, widths, and the mobile drawer. |
| Admin | `apps/admin/src/app/Admin.tsx`, platform settings and secrets modules | Extend the current admin settings and write-only secret paths. Do not reuse admin authority as access to private chat. |
| Local runtime | `compose.yaml`, `scripts/local-dev.ps1`, `playwright.config.ts` | Confirm the persistent Windows workspace and test ports independently. Restore the supervisor after browser tests when previously running. |
| Evidence | `TEST_REPORT.md`, `HANDOFF.md`, `PROGRESS.md`, `TASKS.md` | Record run IDs and outcomes. Link to clean-room or provider-specific evidence where appropriate. |

### Baseline and integration sequencing

- [ ] Confirm the actual branch, upstream, HEAD and dirty paths before touching shared files.
- [ ] Leave pre-existing changes in place. Check overlap in settings, tracker, Admin, OpenAPI files, Web shell, and shared UI before editing.
- [ ] Preserve existing application work while adding isolated feature files first. Patch overlapping files narrowly using their current contents after inspecting their diffs.
- [ ] Distinguish a baseline failure from a new regression. Capture reproductions without secrets or personal records.
- [ ] Establish a local database using the documented local tooling. Verify the integration suite points to `dblue_test`.
- [ ] Use fixtures for an owner, a collaborator, an unrelated member, a revoked member, and an Admin outside the tracker.
- [ ] Set provider mocks as the default local delivery path. Use the host project and credential checks only during the staging step.

## 4. Phase index and gates

| Phase | Ledger ownership | Entry | Exit evidence | Status |
| --- | --- | --- | --- | --- |
| NIC-P00 | NIC-T01 | Approved proposal work | Baseline reconciled and G1–G3 recorded | VERIFIED |
| NIC-P01 | NIC-T02 to T04 | NIC-P00 | Settings registry, contract shapes, migration order | IN_PROGRESS |
| NIC-P02 | NIC-T05 to T09 | NIC-P01 | One runner, durable claims, duplicate and failure tests | IN_PROGRESS |
| NIC-P03 | NIC-T10 to T14 | NIC-P02 | Notification recipients, preferences, unread, outbox | IN_PROGRESS |
| NIC-P04 | NIC-T15 to T18 | NIC-P03 | Tracker event hooks, privacy and reminder coverage | IN_PROGRESS |
| NIC-P05 | NIC-T19 to T24 | NIC-P03 | HTML mail, FCM push, transport failure fixtures | IMPLEMENTED |
| NIC-P06 | NIC-T25 to T31 | NIC-P01 | Chat routes, authorization, idempotent sends | IN_PROGRESS |
| NIC-P07 | NIC-T32 to T34 | NIC-P03 and P06 | Unified Inbox projection and generated client | IMPLEMENTED |
| NIC-P08 | NIC-T35 to T39 | NIC-P07 | Dock, full Inbox, paging, counts and routing | IMPLEMENTED |
| NIC-P09 | NIC-T40 to T45 | NIC-P06 and P08 | Floating chat, expansion, drafts and keyboard flow | IMPLEMENTED |
| NIC-P10 | NIC-T46 to T50 | NIC-P02 and P05 | Settings, operational views and preview adapter plan | IN_PROGRESS |
| NIC-P11 | NIC-T51 to T57 | NIC-P04, P09 and P10 | Integrated local evidence and authorized preview evidence | IN_PROGRESS |
| NIC-P12 | NIC-T58 to T62 | NIC-P11 and release authorization | Production migration, activation, smoke and recovery record | BLOCKED |

A checked item reflects completed work within a task. Use the [task ledger](../TASKS.md) for overall status and the [test report](../TEST_REPORT.md#dbl-nic-r1--local-end-to-end-implementation) for evidence.

- G1 approves requirements and exclusions. G2 approves both architectures and approved cross-module boundaries.
- G3 approves this exact plan revision and implementation mode.
- G4 verifies each phase and records follow-on blockers before dependent changes advance.
- G5 records product acceptance and verification limitations. Production release requires its own authorization.

## 5. Phase details

### NIC-P00 · Activate and reconcile

#### NIC-T01 · Baseline and ownership

- [x] Verify workspace root, branch, upstream, current diff, pending migrations, and ownership of overlapping changes.
- [x] Read the relevant architecture decisions and verify this is an additive implementation.
- [x] Record requirement, architecture and plan decisions, approvals, and rollout exclusions.
- [x] Record baseline API, Web and Admin checks against the actual starting state.
- [x] Identify the build sequence needed for shared package declarations and generated OpenAPI.
- [ ] List observed baseline issues with enough detail to distinguish their reruns from feature failures.
- [x] Check whether local background development is running and whether the browser test harness needs those ports.
- [ ] Pass G4 after owner scope, exact plan, and first eligible implementation work are clear.

### NIC-P01 · Contracts and settings

#### NIC-T02 · Define shared setting policies

- [x] Inventory existing platform settings defaults, patch validation, runtime resolution, and cache invalidation.
- [ ] Define typed keys for schedule enabled state, local time, IANA time zone, run budget, concurrency, and per-job flags.
- [ ] Define notification category controls, channel rollout, quiet-hour defaults, retention, retry limits, and provider caps.
- [ ] Define chat feature flag, message bound, rate limits, polling policy, and history retention.
- [ ] Keep all adjustable values in Admin Settings and describe the difference between administrator policy and personal opt-in.
- [ ] Define cross-field checks for deadlines, allowed schedules and transports, including zero or disabled batch behavior.
- [x] Mark the minimal client projection for polling and display capabilities.
- [x] Use the existing write-only secret registry for provider credentials. Expose configured state and revision to authorized Admins.

#### NIC-T03 · Define data ownership and migrations

- [x] Record ownership of job runs, outbox messages, Inbox items, deliveries, and chat rows in their respective module schemas.
- [x] Choose versions after examining current migrations, including uncommitted versions.
- [ ] Review foreign keys to account and tracker records, deletion behavior, indexes, unique identities, and time-zone representation.
- [x] Create additive tables and disabled-by-default feature settings in dependency order.
- [x] Separate database ownership, runtime grants, and provider credentials.
- [ ] Use targeted explicit runtime grants and verify the runtime can perform authorized operations only.
- [ ] Document safe code rollback with additive data available for forward repair.

#### NIC-T04 · Define API projections and shared constants

- [x] Describe the Inbox summary, full feed, mark-read, preferences, registration, chat transcript, send, and Admin schedule shapes.
- [x] Define stable registered type keys and event keys with existing constant naming conventions.
- [x] Treat identifiers and cursor fields as opaque in clients.
- [x] Bind cursors and filters to the requester, route, and resource scope.
- [ ] Agree on status mappings for unavailable, invalid, conflict, and rate-limited cases.
- [x] Keep contract types generated from the server rather than re-declaring them in app components.
- [ ] Pass G4 after ownership, additive migration order, setting schema, and contract behavior are clear.

### NIC-P02 · Single scheduled trigger and runner

#### NIC-T05 · Define scheduler adapter and trigger

- [ ] Define a transport-neutral occurrence envelope with an occurrence ID, scheduled time, and environment scope.
- [x] Accept only authenticated scheduler calls through an adapter and validate the envelope.
- [x] Keep job identity and executable handler selection out of the externally supplied trigger payload.
- [ ] Resolve current approved schedule revision and active state before planning jobs.
- [x] Define how a repeated event maps to the same logical daily occurrence in the selected zone.
- [ ] Handle earlier or delayed provider dispatch, schedule changes, and daylight-saving boundaries.
- [x] Test local trigger execution through the same boundary without a provider connection.

#### NIC-T06 · Register handlers and dependencies

- [x] Define a small registry of named handlers and explicitly declared dependencies.
- [x] Validate duplicate keys, unknown prerequisites, and cycles before accepting a registry.
- [ ] Resolve which jobs are enabled and due using the current settings snapshot and durable history.
- [x] Run dependents after prerequisites succeed.
- [x] Allow unrelated work to continue within the configured concurrency limit if one job fails.
- [ ] Set handler budgets and leave time for durable final state before function timeout.
- [x] Keep module methods independent of Vercel request objects and deployment configuration.

#### NIC-T07 · Persist runs and claims

- [x] Create one durable retained run record per work occurrence with a uniqueness constraint.
- [ ] Track job key, attempt, state, timestamps, lease identity, and safe failure summary.
- [x] Claim leases with short transactions and condition updates on the current lease identity.
- [x] Avoid state updates from stale runners after their lease expired.
- [x] Keep database connections and locks away from outbound provider calls.
- [ ] Preserve interrupted work and resume safely on the next authorized trigger.
- [x] Distinguish provider acceptance from delivery and user read state in storage.

#### NIC-T08 · Add due-work planning and recovery

- [ ] Plan due items using current settings and durable checkpoints.
- [ ] Use local calendar dates for user-facing windows and stable UTC timestamps for execution history.
- [ ] Advance checkpoints only after the corresponding work is durably recorded.
- [ ] Skip reminders past their useful window and preserve non-expired pending work.
- [x] Record blocked dependents with no provider call.
- [ ] Preserve unique identities across reruns and schedule revision edits.
- [ ] Expose last run, next effective run, backlog and safe outcomes to authorized Admins.

#### NIC-T09 · Verify runner behavior

- [ ] Run one job, an empty registry, and jobs spanning at least two dependency levels.
- [x] Deliver the same occurrence simultaneously to two runners.
- [ ] Verify stable ordering for prerequisites and bounded overlap for independent handlers.
- [ ] Interrupt a claim and verify later recovery without stale overwrite.
- [ ] Verify invalid identity and malformed occurrence have no side effects.
- [ ] Exercise pause, skipped local day, duplicate local day, and failed prerequisites.
- [ ] Record G4 evidence for the transport-neutral runner.

### NIC-P03 · Notification policy and store

#### NIC-T10 · Create typed domain event intake

- [ ] Define allowed event types, payload versions, and minimum resource identifiers.
- [x] Reuse the producer's SQL transaction to write the outbox row.
- [x] Store no user-supplied text in push metadata or job logs.
- [x] Place uniqueness on business event or source version and recipient.
- [x] Roll back the outbox event when its domain operation fails.
- [ ] Provide explicit handling for unsupported versions and malformed stored references.

#### NIC-T11 · Persist recipient Inbox items

- [x] Derive recipients server-side from event type and authorized relationships.
- [x] Insert or update recipient rows with stable grouping identifiers.
- [x] Store minimal safe payloads and resolve protected labels at read time.
- [x] Track read and dismissal timestamps per recipient.
- [x] Support owner-specific access removal notices with a safe account-level destination.
- [ ] Audit private previews, expiry, removed resources, and stale rows.

#### NIC-T12 · Implement channel preferences and eligibility

- [ ] Resolve Admin policy, account opt-in, category settings, and per-account mute.
- [ ] Recheck current membership and privacy shortly before a delivery attempt.
- [ ] Check consent, verified email, registration ownership, expiration and quiet hours before provider dispatch.
- [ ] Define expiry for reminders and apply local-date deduplication.
- [x] Keep in-app state available when external providers are disabled or unavailable.
- [ ] Ensure resetting preferences leaves core access notices and prior read state predictable.

#### NIC-T13 · Implement durable deliveries

- [x] Store a unique delivery row per event, account, channel and destination.
- [ ] Record safe provider acceptance, retryable fault, terminal fault, ambiguity, or suppression.
- [ ] Use capped claims and provider-level budgets.
- [ ] Requeue only safe failures and hold SMTP outcomes that may already have been accepted.
- [x] Retry through the next shared trigger within time-to-live and attempt limits.
- [ ] Verify that a revoked or opted-out target is withdrawn before a retry.

#### NIC-T14 · Verify notification isolation

- [x] Attempt feed enumeration across two accounts.
- [ ] Verify duplicate and rolled-back events produce the expected recipient result.
- [ ] Exercise mute, opt-in, feature disablement, dismissal and expiry.
- [ ] Verify disabled accounts and stale registrations have no transport calls.
- [ ] Verify unread counts agree with authorized items.
- [ ] Record G4 evidence for data integrity and channel branching.

### NIC-P04 · Consistency Tracker integration

#### NIC-T15 · Add lifecycle events

- [ ] Emit membership granted, reactivated, and removed from their existing successful write transactions.
- [ ] Compare prior and next state so repeated no-op updates emit no new notice.
- [ ] Emit archive and restore only for a genuine transition.
- [ ] Resolve affected enabled accounts and exclude unnecessary self-notifications.
- [ ] Preserve the existing authorization and response contracts.

#### NIC-T16 · Add due reminders and milestone inputs

- [ ] Inspect tracker calendar helpers before adding time-zone or date math.
- [ ] Select eligible trackers and members in bounded indexed batches.
- [ ] Suppress archived trackers and completed or expired reminders.
- [ ] Combine overlapping reminder reasons into one user-facing item per occurrence.
- [ ] Dedupe milestones across check, undo, and recheck.
- [ ] Keep recaps off until category settings and digest behavior are verified.

#### NIC-T17 · Enforce sharing and revocation

- [ ] Route notification policy through the existing tracker membership and day/month visibility rules.
- [ ] Let members receive notices about their own private activity under personal preferences.
- [ ] Require shared scope at both levels for another member's day-specific content.
- [ ] Hide or withdraw private previews and their unread counts if visibility changes.
- [ ] Suppress queued external delivery after access loss or a relevant privacy change.
- [ ] Route account-level access removal to the tracker list.

#### NIC-T18 · Verify tracker scenarios

- [ ] Test the owner, two members on the same date, and one revoked outsider.
- [ ] Cover Private month with Shared day and Shared month with Private day.
- [ ] Cover migrated legacy private activity and new defaults.
- [ ] Confirm day and month controls, All cards, and green heatmaps still work.
- [ ] Verify updates eligible for digest and updates handled only through a toast.
- [ ] Record G4 with real PostgreSQL integration evidence.

### NIC-P05 · Gmail SMTP and Firebase push

#### NIC-T19 · Configure SMTP securely

- [ ] Place the SMTP adapter in the notifications module and depend on an internal sender interface.
- [x] Read sender policy at runtime and retrieve the credential via server-only storage.
- [x] Configure the authorized Gmail sender with TLS and bounded socket and command times.
- [ ] Keep one adapter per runtime instance where useful and confirm it can recover from failed connections.
- [x] Exclude recipient addresses, SMTP payloads, and provider credentials from application logs.

#### NIC-T20 · Render complete HTML messages

- [ ] Author trusted checked-in templates for access grant, account-level access removal, and approved digest types.
- [x] Use a complete document with language, head, and body.
- [x] Interpolate escaped text only into explicitly defined slots.
- [x] Construct Dblue links from approved origins and server-owned route builders.
- [x] Submit the rendered document only in the mail `html` field.
- [ ] Inspect the final delivered MIME for the expected HTML and absence of a plain-text part.
- [x] Confirm template files are included in the API deployment artifact.

#### NIC-T21 · Verify email failure handling

- [ ] Test missing sender settings, invalid auth, connection failure, rejection, quota, and provider timeout.
- [x] Represent a timeout after possible SMTP acceptance as ambiguous.
- [ ] Preserve deduplication after an interrupted request or runner.
- [ ] Hold invalid or permanently rejected destinations for review under policy.

#### NIC-T22 · Add account-bound push registrations

- [x] Define a bounded registration DTO and an installation key.
- [x] Authenticate registration and removal against the current account.
- [x] Refresh an existing installation without duplicating rows.
- [x] Clear registrations on opt-out and detach the correct browser installation on sign-out.
- [ ] Clear stale or invalid registrations without logging token values.
- [ ] Test registration ownership after an account switch on the same browser.

#### NIC-T23 · Build FCM delivery and service worker

- [x] Use supported Firebase Web APIs and Firebase Admin delivery from the API.
- [x] Request browser permission only after an explicit user action.
- [x] Load only public Firebase configuration in the client.
- [x] Use a scoped worker, an allowlisted click route, and generic title and message text.
- [ ] Test foreground refresh, background alert, unsupported browsers, denied permission, and expired credentials.
- [x] Keep personalized API data out of service worker caches.

#### NIC-T24 · Run transport and budget checks

- [ ] Verify lock release around provider calls.
- [ ] Verify rate caps, channel opt-in, invalid token cleanup, and opt-out at dispatch time.
- [x] Confirm no provider call bypasses the scheduled worker path.
- [ ] Use provider doubles locally and record live SMTP and FCM evidence separately if staging is authorized.
- [ ] Pass G4 once the module has predictable fallbacks and documented provider prerequisites.

### NIC-P06 · Chat backend

#### NIC-T25 · Add chat persistence

- [x] Store tracker-scoped direct conversations with a normalized unique participant pair.
- [x] Store conversation sequence, member identity, client idempotency key, message body, and timestamps.
- [ ] Index recent conversation activity and message order for bounded reads.
- [x] Create per-participant read cursors with monotonic update semantics.
- [ ] Review deletion and retention under the approved tracker access policy.

#### NIC-T26 · Resolve participants and authorization

- [x] Derive requester identity from the existing Dblue session.
- [x] Verify both participants have active access within the same tracker on creation and each subsequent operation.
- [ ] Keep authorization inside the service operation and check it before resolving cached previews.
- [x] Deny direct ID access to unrelated accounts and administrators outside the tracker.
- [ ] Ensure a revoked member's conversation disappears from both participants' authorized projections.

#### NIC-T27 · Implement conversation lifecycle

- [x] Create or return the same conversation for the same pair and tracker.
- [x] Test two simultaneous creates from different participants.
- [x] Return a minimal conversation summary and a safe profile label.
- [x] Keep different tracker contexts independent for the same two participants.

#### NIC-T28 · Send messages transactionally

- [x] Validate UTF-8 text after trimming and enforce configurable length and rate limits.
- [x] Assign a durable sequence under a narrow write transaction.
- [x] Insert the message and its outbox event together.
- [x] Return the existing message for an identical retry and conflict for changed input using the same ID.
- [ ] Ensure logging contains identifiers and outcomes only.

#### NIC-T29 · Read transcript history

- [x] Fetch initial latest messages in a bounded page.
- [x] Support earlier history and newer incremental messages with separate cursor directions.
- [x] Bind cursors to conversation and requester.
- [x] Preserve sequence ordering on timestamp ties and concurrent sends.
- [x] Return safe no-store responses.

#### NIC-T30 · Mark messages read

- [x] Advance a cursor only to a visible message in the same conversation.
- [x] Atomically keep the greater cursor across tabs and devices.
- [x] Count unread incoming messages while excluding the sender's own messages.
- [x] Notify the browser state when a cursor change affects the Inbox.

#### NIC-T31 · Verify chat server workflows

- [ ] Test unauthorized send, read, mark-read, and conversation creation.
- [ ] Verify duplicate send behavior, two-way ordering, and separation across trackers.
- [ ] Test revocation with warm cache and pending delivery.
- [ ] Verify a gated or disabled chat module returns consistent status responses.
- [ ] Record G4 after focused API and PostgreSQL coverage passes.

### NIC-P07 · Unified Inbox API and contract

#### NIC-T32 · Build the preview projection

- [x] Aggregate active types from authorized data with stable priority.
- [x] Return at most three types and at most two visible rows per type.
- [x] Derive type overflow and overall overflow independently.
- [x] Return the combined authorized unread count beyond the dock caps.
- [x] Represent chat once per conversation and notification events once per recipient item.

#### NIC-T33 · Build full Inbox endpoints

- [x] Add all-type and type-specific feed reads with cursor pagination.
- [x] Scope input filters, cursor payload and projected fields to the active account.
- [x] Check capability and resource access during open and mark-read.
- [ ] Implement read, dismiss, and bounded bulk-read semantics.
- [ ] Exercise empty pages, final pages, equal dates, and filtering after inbox updates.

#### NIC-T34 · Generate consumer interfaces

- [x] Register approved routes in the OpenAPI generator.
- [x] Build shared constants and NestJS before generating the client.
- [ ] Verify deterministic contract generation.
- [ ] Check all client entry points and ensure error shapes align with existing UI handling.
- [ ] Capture G4 acceptance for all cap, overflow, privacy and read-count states.

### NIC-P08 · Inbox Web experience

#### NIC-T35 · Mount one dock

- [x] Add the Inbox once in the authenticated Web shell immediately above Profile.
- [ ] Reuse shared shadcn primitives, Tailwind, existing typography, and navigation overflow behavior.
- [ ] Preserve resize, collapse, mobile drawer, and profile interactions.
- [x] Keep Admin private-chat views out of the Admin application.

#### NIC-T36 · Build group disclosure and review visuals

- [x] Apply the reference hierarchy using one exterior card, icon, title, optional time and disclosure.
- [x] Render an accessible indented list with subtle connectors for item groups.
- [x] Keep labels understandable without color.
- [ ] Measure narrow sidebar layout and support long titles and overflow.
- [ ] Compare the real layout against the [Inbox wireframe](20-chat-module-architecture.md#one-inbox-in-the-secondary-navigation).

#### NIC-T37 · Implement both View more controls

- [x] Show type-specific View more only when that type has additional rows.
- [x] Open the full Inbox prefiltered to the selected type.
- [x] Show the lower View more when more eligible types exist.
- [x] Open the all-type feed from the lower link and make the Inbox heading a stable entry point.
- [x] Keep preview caps constant while navigating into the full view.

#### NIC-T38 · Implement the full Inbox

- [x] Use the shared browser request queue and query state.
- [x] Preserve prior rows during incremental refresh and append cursor pages on scroll.
- [x] Use matching first-load skeletons and focused retry behavior.
- [ ] Keep unread count consistent across dock, feed, and private-resource invalidation.
- [ ] Open authorized tracker and platform paths and mark successful opens read.

#### NIC-T39 · Verify dock usability

- [ ] Test keyboard disclosure and routing in desktop and compact layouts.
- [ ] Test four eligible categories and at least three items in one type.
- [ ] Test long names, no unread items, no eligible types, and failed network requests.
- [ ] Verify sign-out and account switching clear private cached data.
- [ ] Record G4 responsive and accessibility evidence.

### NIC-P09 · Floating chat Web experience

#### NIC-T40 · Add panel and mode state

- [x] Mount one floating chat host in the signed-in shell.
- [x] Open the selected conversation from Inbox without replacing the active workspace.
- [ ] Use Zustand for panel mode, selected conversation and scoped drafts.
- [ ] Clear account-local state on sign-out and the affected thread on revocation.

#### NIC-T41 · Render reference-based message cards

- [x] Use a soft gray field with stacked white message cards, left-side avatar, sender name and message body.
- [x] Use existing Avatar and initials fallback.
- [x] Apply existing sizing and text tokens, with accessible line wrapping and selection.
- [x] Render self messages with an explicit You label.
- [ ] Review the [floating panel wireframe](20-chat-module-architecture.md#floating-chat-panel).

#### NIC-T42 · Implement expansion and focus

- [x] Keep the desktop floating version non-modal.
- [x] Expand into an accessible larger dialog and restore the compact geometry.
- [ ] Preserve draft, scroll anchor and active conversation on mode changes.
- [ ] Close restores focus to the source row or Inbox control.
- [x] Use full-height mobile presentation and coordinate with the drawer and toasts.

#### NIC-T43 · Implement composer and retries

- [ ] Validate body through existing input patterns.
- [ ] Assign one client send ID and reconcile temporary and durable message entries.
- [x] Show Send progress and preserve failed text for retry.
- [x] Prevent duplicate clicks from creating duplicate requests or messages.
- [x] Render user text as text and route app links through known safe behavior.

#### NIC-T44 · Implement transcript freshness

- [x] Poll incrementally only for open chat during eligible foreground periods.
- [ ] Refresh on focus and reconnect with budgeted backoff.
- [x] Preserve the scroll anchor when prepending older messages.
- [x] Avoid jumping the reader down during history review.
- [ ] Advance read state after new messages are actually visible.

#### NIC-T45 · Verify conversation UI

- [x] Use two accounts across separate browser contexts.
- [ ] Test sending, retries, reconciling across tabs, mobile expand and close, and unread counts.
- [ ] Test stale data on revisit during a slow response.
- [ ] Test role revocation during an open panel and after cache reuse.
- [ ] Pass G4 on desktop, compact and keyboard paths.

### NIC-P10 · Admin and operational controls

#### NIC-T46 · Implement scheduler settings

- [ ] Group controls under Admin → Settings → Scheduled jobs.
- [ ] Distinguish requested schedule from effective schedule and next run.
- [ ] Audit authorized changes and use optimistic revision checks.
- [ ] Surface apply conflicts and provider unavailability accurately.
- [ ] Keep one registered scheduler identity per environment.

#### NIC-T47 · Implement provider and chat policy screens

- [ ] Provide module rollout, category, retention and channel controls.
- [ ] Reuse write-only secret configuration, revision and redaction patterns.
- [ ] Show enabled and configured states independently.
- [ ] Preserve administrative scope without exposing private away-from-user content.

#### NIC-T48 · Implement operational read models

- [ ] Show last run, state, next effective run, backlog and safe counts.
- [ ] Distinguish scheduled, skipped, partial, failed and recovered states.
- [ ] Avoid surfacing raw job payloads, chat text or provider secrets.
- [ ] Expose timing, lease and provider failure indicators needed to diagnose a backlog.

#### NIC-T49 · Wire preview scheduler adapter

- [ ] Verify Preview tenancy and free-tier capability before configuring a real target.
- [ ] Connect the one provider schedule to an authenticated trigger adapter.
- [ ] Keep delivery modes isolated from production credentials and recipient data.
- [ ] Apply time zone and next occurrence changes using authorized scheduler controls.
- [ ] Verify removal or pause prevents later triggering by the previous adapter.

#### NIC-T50 · Verify Admin and operator behavior

- [ ] Test ordinary account denial and authorized access.
- [ ] Test stale setting revision, apply failure, pause, and effective value recovery.
- [ ] Verify try/retry actions never bypass the runner.
- [ ] Verify sensitive provider data remains write-only.
- [ ] Capture G4 for Admin settings and a local simulator or approved Preview.

### NIC-P11 · Integrated verification

- [x] NIC-T51 · Run workspace build, lint, typecheck and targeted unit tests. Compare failures against the baseline.
- [ ] NIC-T52 · Apply all migrations to clean local and isolated test databases and inspect role grants.
- [x] NIC-T53 · Run API integration tests with multiple actors, two concurrent scheduler invocations, and provider doubles.
- [x] NIC-T54 · Run Playwright and accessibility checks on Chrome, Edge, and compact configurations.
- [ ] NIC-T55 · Measure Inbox call volume, chat polling, due-record query plans, Neon connections, and runner wall-clock time.
- [ ] NIC-T56 · If authorized, verify a staging schedule execution and one opted-in staging Gmail and FCM recipient.
- [ ] NIC-T57 · Capture evidence per requirement, correct regressions and obtain G5 acceptance or record limitations.

### NIC-P12 · Authorized release and recovery

- [ ] NIC-T58 · Confirm target project, schema revision, runtime credentials, feature flags, maintenance policy, and release authorization.
- [ ] NIC-T59 · Apply additive migrations, verify the schema ledger and app health, and deploy with delivery paused.
- [ ] NIC-T60 · Enable the requested feature cohort then activate one scheduler. Confirm requested and effective schedule agree.
- [ ] NIC-T61 · Verify health, protected Inbox, counts, chat, a safe scheduler occurrence, and approved provider smoke evidence.
- [ ] NIC-T62 · Record deployed revisions and operations, reconcile documentation, and monitor the first configured run.

## 6. Verification matrix

| Test ID | Scenario | Evidence |
| --- | --- | --- |
| NIC-TC01 | Duplicate, interrupted, or overlapping trigger | One logical occurrence, recoverable claims, and no duplicated effects |
| NIC-TC02 | Dependency failure and time budget | Unrelated jobs continue, dependents record why they were skipped |
| NIC-TC03 | Admin policy and revision | Unprivileged writer denied, valid revision audited, failed scheduler sync visible |
| NIC-TC04 | Notification channel policy | Opt-in, mute, consent, visibility, retry, and expiry respected |
| NIC-TC05 | Gmail payload and FCM registration | Approved HTML result, safe push metadata, invalid registrations handled |
| NIC-TC06 | Tracker permissions and legacy privacy | Private day and month behavior, revoked users, and current defaults |
| NIC-TC07 | Chat direct-ID isolation and retries | Unrelated user denied, repeated same message ID handled idempotently |
| NIC-TC08 | Inbox two-dimensional overflow | Caps, filtered and unfiltered View more actions, count beyond preview |
| NIC-TC09 | Floating panel usability | Expand, restore, mobile navigation, keyboard focus, draft and scroll state |
| NIC-TC10 | Browser freshness and recovery | Stale revisit, polling, reconnect, read cursor, and logout |
| NIC-TC11 | Preview and release smoke | Deployed schema, approved endpoints, trigger and provider checks |

### Local commands and evidence order

1. Run `pnpm db:up` and verify the target is local before applying migrations.
2. Run `pnpm db:migrate` for local development and `pnpm db:migrate:test` for the isolated database.
3. Run `pnpm --filter @dblue/constants build`, then `pnpm exec turbo run build lint typecheck test:unit`.
4. Run `pnpm contract:generate` after the API build and review the generated changes with `git diff --check`.
5. Run `pnpm test:integration` with an isolated PostgreSQL connection.
6. Check scheduled-task status and stop persistent Windows dev if it occupies Playwright ports.
7. Run `pnpm test:e2e` and restore the previous local supervisor state afterward.
8. Record command outcomes, environment, fixtures, and limitations without logging credentials.

## 7. Failure handling and rollback

| Condition | Immediate recovery |
| --- | --- |
| Duplicate or overlapping trigger | Observe the original lease and occurrence. Inspect job identities before any replay. |
| Failed scheduler policy sync | Keep the prior effective schedule visible. Reconcile the stored revision and provider registration before retrying. |
| Invalid or compromised provider secret | Disable the affected channel, rotate through authorized server-side configuration, and retain generic in-app delivery. |
| Unexpected backlog or budget exhaustion | Pause optional digest work and verify bounded processing through the next trigger. |
| Private preview or revoked recipient regression | Disable the affected release surface and stop queued external delivery. Verify direct route and UI exposure before re-enable. |
| One component fails after release | Use capability flags and a forward API fix first. Retain additive schema and run history while recovering. |
| Scheduler host migration | Pause the old adapter, reconcile active leases and occurrence ledger, enable the new adapter, then verify only one active schedule per environment. |

### Release checklist

- [ ] Approvals, revision and environment are documented.
- [ ] All relevant migrations are verified before dependent routes run.
- [ ] Local and preview failures have an explicit disposition.
- [ ] Development fixtures and mocked credentials will not reach hosted environments.
- [ ] One active provider schedule is verified and the requested time matches the acknowledged effective schedule.
- [ ] No private data or credentials are present in logs, provider payloads or screenshots.
- [ ] User-facing release follows the approved rollout and rollback controls.
- [ ] Run evidence, release commit, provider limits and unresolved checks are recorded in canonical documents.

## 8. Local enablement and hosted trigger handoff

1. Confirm migrations `20270102223400` through `20270102223700` are applied after the scheduler, outbox, and chat foundation migrations.
2. In the local Admin app, open **Settings → Chat** and enable tracker chat to exercise the work area with two active tracker accounts. The Web dock is above Profile. Use **New chat** in a tracker to choose a member.
3. In **Settings → Notifications**, configure the approved HTTPS Web origin and provider values only in the environment authorized for live testing. Set the Gmail sender address and app password. Set the public Firebase Web project fields and VAPID public key, and put the matching service account in the write-only credential field.
4. Opt a staging test account into each channel from **Inbox → Notification preferences**. Follow browser consent for push. Use a verified Google account for Gmail delivery.
5. In **Settings → Scheduled jobs**, choose the local daily time, time zone, and run budget. Set the write-only scheduler trigger credential. Keep the runner paused until the adapter is ready.
6. Connect one approved scheduler adapter to `POST /api/v1/internal/scheduled-jobs/trigger` with the configured bearer credential and JSON body `{"scheduledAt":"<original UTC occurrence in ISO 8601 format>"}`. Pass the original scheduled timestamp even when delivery is delayed. Each retry uses the same timestamp. The runner deduplicates the logical day and validates the configured time zone and time.
7. Vercel's hosted schedule and its queue bridge must be provisioned and verified separately. The current status panel shows the requested policy and the last actual run. It has no provider acknowledgement until a hosted adapter is established. [Vercel Schedules](https://vercel.com/docs/schedules)
8. Verify the authorized trigger, result counters, consent and revocation, and one controlled live send per enabled channel before release. Keep previews generic and redact credentials from evidence.

## 9. Remaining work

The local Inbox, tracker notices, two-account chat, and shared trigger are working. Gmail and Firebase passed tests with simulated providers. The implementation is in the local workspace. Hosted orchestration, live sender verification, and release are still open. [Test report](../TEST_REPORT.md)

### Assistant responsibilities

| Area | Remaining work |
| --- | --- |
| Hosted scheduler | Connect one Vercel schedule to the authenticated runner. Sync Admin changes to that schedule and show the acknowledged next run, pause state, and any mismatch. Verify duplicate, delayed, interrupted, and missed triggers in Preview. |
| Job controls and recovery | Finish per-job controls and eligibility, recovery and retention handling, and Admin backlog and retry visibility. Check the function runtime and request budget under realistic load. |
| Live email | Verify Gmail SMTP from the deployed API. Inspect the delivered email for a complete HTML body, an authorized Inbox link, and the expected recipient. Verify paused or expired work and provider failure handling. |
| Live push | Verify permission prompt, Firebase registration, foreground and background delivery, click-through, token rotation, opt-out, sign-out, and account switching on a real supported browser. Confirm the Preview origin and service worker. |
| Inbox and chat review | Verify both View more paths with overflow fixtures, narrow sidebar sizes, keyboard focus during expand and restore, reconnect behavior, and thread state across tabs. Fix any gaps found. |
| Preview release | Review the diff so unrelated changes stay out of the release, run CI, apply migrations to the isolated Preview database, and smoke-test signed-in tracker, Inbox, chat and Admin flows. Report the release candidate and results. |
| Production release | After authorization, apply pending production migrations, merge and deploy the agreed changes, verify all three apps and the single schedule, and check the first scheduled run. |

### Owner responsibilities

| When | What to provide or approve |
| --- | --- |
| To start hosted testing | Approve a **Preview deployment and controlled live test sends**. Confirm which Vercel projects and isolated Neon database to use. If you’re connecting Vercel manually, confirm the projects are connected and provide the Preview Web, Admin, and API URLs. |
| For the Preview database | Confirm which database and branch are safe to migrate. Provide migration access privately if it isn’t already available. The Preview API should point to that database. |
| For live Gmail | Enter the Gmail sender address and its app password in the corresponding Admin Settings fields. Identify a consenting, admitted test recipient with a verified sign-in email. |
| For live Firebase | In Admin Settings, enter the public Firebase Web configuration and VAPID public key under **Notifications**, and the Firebase service account credential under **Provider credentials**. Use a consenting test user and a supported browser. |
| For hosted jobs | Confirm the daily run time and IANA time zone, including whether to keep midnight. Confirm the Web origin for delivery links and provide Vercel project access for the single schedule, or make the connection yourself as agreed. Store the scheduler trigger credential privately in Admin and the scheduler. |
| Before release | Accept the Preview result and explicitly authorize merging to `master`, applying production Neon migrations, and enabling any production scheduler or outbound channels you want live. |

Enter provider credentials in the write-only Admin fields or use your private credential workflow. Project names, URLs, public Firebase settings, and the preferred schedule can be shared normally.

### Optional features to prioritize

- Self-only daily reminders, missed-activity and streak prompts, milestones, and weekly or monthly digests.
- Per-category preferences, mute controls, quiet hours, and their scheduling and retention rules.
- Additional events from the [Consistency Tracker notification catalogue](19-notification-module-architecture.md#consistency-tracker-notification-catalogue).
- Future chat capabilities such as groups, attachments, message editing and deletion, and a different transcript-access policy after membership ends.

Local Inbox and chat testing can proceed with the existing local setup. The first hosted milestone is permission to use an isolated Preview for live verification.
