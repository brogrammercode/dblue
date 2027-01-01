# 12 · Admin Implementation Runbook

Build the private operator interface in `apps/admin`. Admin Settings is the editor for all adjustable application configuration, including values used by both the API and the web workspace. The NestJS API owns permission checks, validation, persistence, revisions, and audits. Follow the [API Rulebook](06-api-rulebook.md), [Web Rulebook](07-web-rulebook.md), and [Dblue Design System](08-design-system.md). See the [overall setup](09-overall-setup-runbook.md), [API implementation](10-api-implementation-runbook.md), and [web implementation](11-web-implementation-runbook.md) for dependencies.

## Plan metadata

| Field | Value |
| --- | --- |
| Runbook ID | `ADMIN-RB-01` |
| Revision and state | Alignment draft 1 · DRAFT |
| Owner, reviewer and approval date | Record in the applicable approved plan |
| Execution mode | Pending G3 |
| Targets | Local, isolated test, staging, and separately authorized production |
| Sources | [API Rulebook](06-api-rulebook.md), [Web Rulebook](07-web-rulebook.md), [Dblue design system](08-design-system.md), and [folder and deployment rules](05-folder-and-file-structure-rules.md). |

This is a project-specific planning reference under the [root RUNBOOK.md](../RUNBOOK.md). Use its templates and gates to instantiate the approved plan and task ledger. The reference IDs below identify proposed work. Match existing approval records to their exact scope and revision before executing.

## Objective, scope, and prerequisites

- **In scope** — First-time setup, authorized operator UX, runtime settings, change review, audit, restore, and safe integration diagnostics.
- **Out of scope** — Unapproved production administration, new role powers, provider credential editing in the browser, and unrelated operator dashboards.
- **Open prerequisites** — Confirm the first operator, accepted roles and capabilities, approved settings inventory, environment ownership, and restore authority.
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

Use API setup, auth, settings and audit contracts. Coordinate the restricted first-admin UI with API before declaring initialization verified. Share UI and transport with web, then verify settings effect in web without a rebuild. Role grants and live provider sends remain separately gated when required.

| Phase | Milestone | Reference tasks | Exit criteria |
| --- | --- | --- | --- |
| `ADMIN-PH-00` | `ADMIN-MS-00` | ADMIN-T-001–ADMIN-T-002 | Route and capability ownership is reviewable |
| `ADMIN-PH-01` | `ADMIN-MS-01` | ADMIN-T-003–ADMIN-T-006 | Admin builds, routes and targets the correct API environment |
| `ADMIN-PH-02` | `ADMIN-MS-02` | ADMIN-T-007–ADMIN-T-012 | Authorized setup and separate admin sign-in verified |
| `ADMIN-PH-03` | `ADMIN-MS-03` | ADMIN-T-013–ADMIN-T-018 | Protected shell, overview and cache states are usable |
| `ADMIN-PH-04` | `ADMIN-MS-04` | ADMIN-T-019–ADMIN-T-024 | Settings registry metadata drives typed permitted controls |
| `ADMIN-PH-05` | `ADMIN-MS-05` | ADMIN-T-025–ADMIN-T-036 | Save, validation, conflict and runtime propagation are proven |
| `ADMIN-PH-06` | `ADMIN-MS-06` | ADMIN-T-037–ADMIN-T-042 | Audit visibility, access revocation and authorized restore are verified |
| `ADMIN-PH-07` | `ADMIN-MS-07` | ADMIN-T-043–ADMIN-T-048 | Diagnostics handle provider faults and setup recovery safely |
| `ADMIN-PH-08` | `ADMIN-MS-08` | ADMIN-T-049–ADMIN-T-054 | Admin browser, accessibility and deployment evidence is present |
| `ADMIN-PH-09` | `ADMIN-MS-09` | ADMIN-T-040–ADMIN-T-042, ADMIN-T-046–ADMIN-T-048, ADMIN-T-053–ADMIN-T-054 | Operator can verify or recover an authorized change |

Treat earlier phase milestones and applicable cross-runbook milestones as prerequisites. If approved integration sequencing changes that order, record the explicit dependency, owner and verification step in the plan. Apply G4 to implementation phases, including those with release checks.

## Phase 0 · ADMIN-PH-00 · Confirm scope and the operator journey

- [ ] Review the current API route inventory, settings schema, session rules, design tokens, shared component variants, and browser queue implementation before creating admin-specific patterns.
- [ ] Define the minimum live admin surfaces. Start with one-time setup, sign-in, overview, settings grouped by module, and audit history. Add account and access management only for operations with defined API permissions and audit behavior.
- [ ] Agree on routes and stable navigation labels. Use `/sign-in` for sign-in and `/manage/...` for admin screens, such as `/manage/settings`, `/manage/audit`, and `/manage/access`. Use `/manage/setup` for the restricted initial setup flow. Confirm these match the Vercel fallbacks.
- [ ] Map roles and capabilities before implementing menus. At minimum, distinguish opening admin, reading settings, editing settings, viewing audits, and managing access. Ensure the audience for a setting is explicit and least-privilege. Document any decision about who can assign roles before shipping user management.
- [ ] Define evidence for completion. An approved admin changes a setting, sees a saved revision and audit event, and verifies the web or API adopts it without a rebuild. A regular user cannot perform the action through the UI or API.

## Phase 1 · ADMIN-PH-01 · Scaffold and deploy the admin boundary

- [ ] Create the Vite React TypeScript project in `apps/admin` with package name `@dblue/admin`. Add `dev`, `build`, `lint`, `typecheck`, and `test:unit`. Keep admin routes and components inside this app. Share only stable contracts and primitives through workspace packages.
- [ ] Link `packages/ui`, `packages/api-client`, and `packages/constants`. Mount React Router, TanStack Query, and required shared providers once. Import the shared Tailwind theme and fonts. Verify typography, colors, and control heights match the workspace specimen.
- [ ] Set a local Vite dev port for admin and a relative `/api/*` proxy to the API. Verify `/api/v1/health` reaches the API through the admin origin. Add `apps/admin/vercel.json` with environment-specific, host-scoped API rewrites and SPA fallbacks for `/manage/*` and `/sign-in`.
- [ ] Set up its separate Vercel project with `apps/admin` as Root Directory, Vite preset, Node.js 24, selected production branch, workspace files enabled, and `dist` output. Use `pnpm -w exec turbo run build --filter=@dblue/admin` as the web build command described by the folder guide.
- [ ] Keep custom application `VITE_*` variables out of admin builds. Read runtime values from the admin API or the allowlisted public bootstrap client. Keep credentials in server-side environment settings. Treat deployment origins and Vercel routing as infrastructure prerequisites.

## Phase 2 · ADMIN-PH-02 · Implement first-time setup and normal sign-in

### First-time setup

- [ ] Use the API setup status to determine whether the restricted setup screen is available. Render a minimal setup shell before normal admin navigation appears. A completed environment should redirect away from setup and the API should deny any attempt to reopen it.
- [ ] Collect the one-time setup secret in a temporary input. Submit it through the documented secure setup request. Keep it out of browser storage, route parameters, state persistence, logs, and analytics. Erase the input after the attempt and show a clear expired or invalid state.
- [ ] Enter the initial public Google client ID and exact approved origins through the restricted settings flow. Validate origin formatting and show which environment is being configured. Require the first administrator to prove Google identity through the verified setup flow before role assignment.
- [ ] Review the values and submit setup completion. Show the circular pending Button state, prevent duplicate submission, and handle a race where another valid setup completed first. On success, transition to the normal admin session and show the saved settings revision.
- [ ] Verify the setup screen with a bogus, expired, and already consumed secret in staging. Confirm an interrupted setup can resume through the approved path without exposing a partially provisioned admin area. Verify the retired secret cannot be used after completion.

### Normal admin authentication

- [ ] Load approved Google public configuration before sign-in. Use the admin hostname authorized for that environment. Submit credentials to the shared API and rely on the admin hostname's session cookie. Do not assume a web workspace session is present on the admin host.
- [ ] Resolve the session and allowed capabilities before rendering protected routes. Use the appropriate skeleton while resolving access. For no session, open sign-in. For a signed-in account lacking admin access, show a dedicated access-denied state without the privileged navigation.
- [ ] Send the session CSRF token on writes. Clear admin query state and pending private work on logout or account switch. Handle a revoked permission or expired session during a mutation without leaving editable controls in an authorized state.

## Phase 3 · ADMIN-PH-03 · Build the admin shell and overview

- [ ] Build persistent admin navigation, responsive drawer, page title, breadcrumbs, current environment label, and account controls using the shared design system. Make it clear whether the operator sees local, preview, or production. Obtain environment identity from trusted deployment or API context rather than a user-editable label alone.
- [ ] Create an overview with actionable information the operator needs, such as bootstrap completion, settings revision, service configuration status, and recent audit activity. Avoid surfacing secret values or raw provider errors. Include authorized links to the relevant settings pages.
- [ ] Use the shared query client and Zustand only for relevant UI state such as expanded navigation. Load independent overview cards through the shared page request scheduler. Reuse cached results on revisit, show per-card skeletons for cache misses, and show a subtle **Refreshing…** label when replacing retained data.
- [ ] Add blocked, empty, loading, offline, and error states per section. Verify medium and narrow viewports, keyboard navigation and drawer focus, browser back/forward, and direct route reload.

## Phase 4 · ADMIN-PH-04 · Define the settings inventory and form metadata

- [ ] Pair every adjustable feature with a registry entry in the API and a category in the admin panel. Confirm the API registry defines the accepted type, range, options, default, visibility, dependencies, and effect timing. Use stable `UPPER_SNAKE_CASE` identifiers from the canonical constants package.
- [ ] Use the following starting inventory. Add settings only with a documented owner, an actual runtime consumer, and tests for an effective change.

| Admin area | Include | Verify after saving |
| --- | --- | --- |
| Platform and Workspace | Enabled tools, flags, enabled navigation, and other adjustable platform behavior | The signed-in bootstrap revision updates. Disabled tools disappear from the launcher and remain inaccessible according to the permission policy. |
| Security and Identity | Approved application origins, public Google client IDs, session policy, and application rate limits within safe bounds | Existing admins remain able to sign in. Invalid origins and unsafe values are rejected. A controlled rate-limit test observes the new threshold. |
| Data and Lists | Default and maximum batch size, JSON request limit within the host ceiling, and timing controls exposed by the feature | List batches respect the updated limit and the API rejects invalid combinations. Old clients return supported errors or continue within the new limits. |
| Browser performance | Initial page request concurrency, cache freshness and retention categories, and other approved browser policies | Browser configuration reflects the new revision. A controlled request trace respects concurrency and cached navigation reuse. |
| Integrations | Google Drive feature enablement, approved public Firebase web values, and safe integration settings used by the active adapters | Provider configuration appears only in the right read model. Enabling an integration requires a verified server credential or a clear unavailable state. |
| Notifications | Enabled email or push channels, quotas, and allowed template selections where applicable | Test sends use approved templates and recipients. Provider credentials stay in the server environment. |

- [ ] Model UI controls by semantic type. Use Switch for booleans, select for fixed allowed values, labeled numeric inputs with unit hints for limits and durations, and a validated list editor for approved origins. Use dedicated review UI for critical multi-value changes instead of an unrestricted JSON editor.
- [ ] Ensure every setting displays purpose, unit, current value, effect timing, and any required permission. Make stale or inherited values understandable. Keep paths and provider references human readable while keeping private credentials and internal operational details out of the interface.

## Phase 5 · ADMIN-PH-05 · Implement editing, revision handling, and recovery

- [ ] Load typed settings and the revision through one admin query per appropriate scope. Cache permission-scoped views in memory and refresh at the configured interval. Keep fetched values in TanStack Query and unsaved form state in React Hook Form.
- [ ] Show dirty sections and confirm navigation when leaving unsaved edits. Validate required fields and units locally, then map authoritative API field errors to the relevant controls. Keep draft input when the API rejects a value or returns a temporary failure.
- [ ] Submit the expected revision with the new value. Disable repeated submission for the pending change and preserve button dimensions. Use the API response as the committed value. Invalidate relevant admin settings, overview, and audit queries after success.
- [ ] When the API reports a revision conflict, preserve the unsaved draft, show the current saved value alongside the proposed edit, and offer a reload and review action. Submit again only against the new revision after user review.
- [ ] Confirm high-impact changes with a readable before-and-after diff and clear impact summary. Validate changes to identity origins and session policy in staging first. Use persistent inline success or error feedback where the operator must act.
- [ ] Implement restore through the normal settings mutation, with expected revision and the same permission checks and validation as a new edit. Show the original revision and the new restoration revision. Verify the restore creates a new audit event and does not erase history.
- [ ] Verify that the API responds safely if the settings store is unavailable. Display last known admin read values only when the session remains authorized and mark them stale. Block saves until a current revision can be verified.

## Phase 6 · ADMIN-PH-06 · Add audit history and access workflows

- [ ] Build the audit view from the permission-scoped API. Request fields needed for the visible columns, such as timestamp, actor label, action, key or record reference, and outcome. Open detail metadata only for authorized viewers.
- [ ] Use cursor-based infinite scrolling with one batch in flight and stop at a null cursor. Preserve loaded rows if later pages fail. Add useful filters by category and action if the API supports them. Keep raw credentials, provider tokens, and sensitive query text out of the audit UI and exports.
- [ ] Verify that the details screen handles missing actor records, deleted tools, denied fields, and time zone display. Link saved revisions to their audit event when the contract supports it.
- [ ] For access management, show only user fields needed by the task, define who can grant or revoke each permission, and require confirmation for privileged changes. Test concurrent changes and ensure the system protects the last recoverable admin. Treat frontend role visibility as guidance and rely on server authorization.
- [ ] Verify permission revocation ends access to admin reads and writes, including pages already open in another browser session. Confirm that audit records remain available to separately authorized operators.

## Phase 7 · ADMIN-PH-07 · Add integration controls and safe diagnostics

- [ ] Display enablement and readiness as separate statuses for Google, Drive, SMTP, and Firebase. Make diagnostics say whether a required server credential is present without exposing the credential. Treat disabled integrations as an expected state.
- [ ] If there is an authorized test-send feature, use approved HTML templates for Gmail and an opted-in test device for FCM. Require operator intent, enforce rate limits, avoid arbitrary recipient input, and log a sanitized audit event. Show clear delivered, failed, or unknown outcomes.
- [ ] Provide an actionable message for invalid public configuration, disabled providers, revoked Drive permissions, and exhausted quotas. Keep raw provider responses in redacted server diagnostics. Verify a provider failure does not block the rest of Admin Settings.
- [ ] Use the approved `vercel.app` and later Cloudflare hostnames when testing Google sign-in, refresh behavior, and cached pages. Check the current origin and environment before troubleshooting mismatched provider credentials.

## Phase 8 · ADMIN-PH-08 · Test the admin implementation and deploy

- [ ] Use Vitest and React Testing Library to test type-driven form rendering, validation, dirty-state handling, authorization-based controls, revision conflict resolution, and shared component variants. Use stable synthetic data.
- [ ] Use Playwright to cover the restricted setup flow in an isolated environment, ordinary admin sign-in, denied user access, a settings update, concurrent edit conflict, audited restore, and subsequent web observation. Test stale navigation, expired sessions, loading skeletons, pending buttons, and retry behavior.
- [ ] Run `pnpm exec turbo run build lint typecheck test:unit --filter=@dblue/admin`, fresh browser checks, and accessibility checks for settings forms, dialogs, and audit tables. Verify screen reader labels, keyboard navigation, layout at narrow widths, and meaningful button focus after save.
- [ ] Deploy to the admin staging Vercel project first. Confirm protected routes reload, `/api/*` targets staging, privileged API requests are private and uncached, and a non-admin receives a denied response. Verify regular web accounts can continue using their own workspace during an admin outage.
- [ ] Deploy production after the required API migrations and settings services are live. Verify admin identity with the production hostname, Cloudflare cache bypass for API traffic, and direct route refresh. Record release IDs and revisions. Use a reversible, preapproved test value or observe an existing setting for production smoke checks.

## Phase 9 · ADMIN-PH-09 · Operate changes and recover safely

- [ ] Before an operational change, verify the environment, scope, current revision, affected clients, and rollback value. For high-impact settings, confirm an authorized operator can still reach the panel and use the audited restore flow.
- [ ] After saving, confirm the audit entry, effective server policy, and client revision. Wait for the documented cache window before deciding a change failed. Check whether the stale value is in the browser, an API instance, or an incorrect environment before making another change.
- [ ] If the admin app is unavailable, inspect the admin Vercel deployment, API health through the rewrite, identity configuration, and Cloudflare headers. Roll back the failed code or proxy change when compatible. Keep ordinary product configuration changes in Admin Settings and use credential rotation and infrastructure recovery through their authorized systems.
- [ ] Close implementation when authorized operators can independently perform first-time setup, sign in, edit settings, observe propagation, inspect audit history, and restore a prior setting. Record confirmed access, supported settings categories, and recovery checks in the release acceptance notes.

## Operator Change Checklist

Use this sequence when exercising a settings change in staging, and for production changes through the approved operational process.

1. Open the intended admin URL. Verify the environment label against the URL and confirm the current account has the specific edit permission.
2. Find the setting by module and read its current value, unit, and effect timing. Record the current revision and the known-good value for restoration. Check related values, such as a default list size against its maximum.
3. Enter the proposed value. Confirm the inline validation and review the before-and-after summary where applicable. Submit once and wait for the pending button to resolve.
4. Confirm the saved revision and link to the audit event. Verify a second admin looking at an older revision receives a conflict when attempting to save.
5. Confirm the affected API request or browser read model reflects the new revision. Reproduce the behavior the setting controls, using the configured refresh window for cached clients.
6. If verification fails, identify whether the issue is validation, permission, wrong environment, stale browser data, stale API settings, or a provider prerequisite. Use the audit record and request ID before retrying.
7. Restore the previous value through the approved save path if required. Verify the restored behavior and second audit event. Record the final revision and close the change with evidence.

| Failure scenario | Expected experience |
| --- | --- |
| Expired setup credential | Clear setup error, no logged credential, no role granted, and a safe restart while the environment remains uninitialized. |
| Ordinary user opens admin | Sign-in or access-denied state. Direct API attempts also fail. Protected queries and admin navigation stay hidden until authorization resolves. |
| Repeated Save during latency | One pending action is visible; repeated activation has no duplicate effect. The saved status displays the authoritative revision. |
| Permission revoked mid-edit | The API denies the write. The UI removes editing access, clears privileged results, and offers the appropriate account recovery path. |
| Provider unavailable | The integration shows a safe unavailable or needs-attention state. Settings and audit history remain usable. |
| Conflicting edits | The second writer sees the committed value and their draft, with a review step before resubmission. Neither history nor the accepted first update is lost. |

## Detailed Execution Checklist

Use these checklists while performing the phases above. Track execution status and verification in the canonical records after the plan is approved.

### Operator inventory and local foundation

#### ADMIN-T-001 · Map management routes

- [ ] List setup, sign-in, overview, settings, audit, and approved access routes.
- [ ] Identify which routes require an active admin session and specific capabilities.
- [ ] Compare route families with Vercel's /manage fallback.
- [ ] Test nested route reload before wiring provider features.

#### ADMIN-T-002 · Map capabilities

- [ ] Define separate permissions for reading, editing, auditing, restoring, and managing access.
- [ ] List which API routes enforce each capability.
- [ ] Choose synthetic accounts that exercise each permission set.
- [ ] Verify an ordinary account has no privileged results on direct API calls.

#### ADMIN-T-003 · Adopt the shared project structure

- [ ] Create apps/admin with the expected @dblue/admin package name.
- [ ] Use the shared router, API client, constants, and UI patterns.
- [ ] Keep admin route implementations inside the admin project.
- [ ] Confirm web builds do not pull admin-only code into their initial bundle.

#### ADMIN-T-004 · Start admin locally

- [ ] Run the Vite server on the documented admin port.
- [ ] Point its development proxy at the local API.
- [ ] Open /sign-in and check relative health through the admin host.
- [ ] Confirm private backend inputs are not present in built assets.

#### ADMIN-T-005 · Deploy admin staging

- [ ] Set apps/admin root, Vite preset, Node 24, and dist output.
- [ ] Use the correct package filter for the Turbo build.
- [ ] Configure staging origin rewrites against the staging API alias.
- [ ] Verify a normal account is denied and a test admin sees authorized content.

#### ADMIN-T-006 · Establish environment context

- [ ] Display the environment in the protected admin shell.
- [ ] Derive this label from trusted deployment or API metadata.
- [ ] Exercise the environment switch using concrete URLs rather than persisted labels.
- [ ] Verify the operator can distinguish preview from production before editing.

### Setup and authentication

#### ADMIN-T-007 · Setup availability

- [ ] Read only the public setup availability signal.
- [ ] Open the restricted setup route while the environment is uninitialized.
- [ ] Avoid exposing admin navigation behind an unverified setup session.
- [ ] Test direct setup access after completion.

#### ADMIN-T-008 · Collect setup proof

- [ ] Use a temporary password-like input for the single-use secret.
- [ ] Post through the authorized setup endpoint without URL parameters.
- [ ] Clear the value after the request and omit it from persistent state.
- [ ] Inspect network and error logs for accidental secret disclosure.

#### ADMIN-T-009 · Configure public provider settings

- [ ] Display a field for approved Google client IDs and allowed origins.
- [ ] Validate formatting and display the effective host for the current setup.
- [ ] Send only the typed setup values allowed by the API.
- [ ] Check wrong-origin and wrong-client error paths with controlled test inputs.

#### ADMIN-T-010 · Confirm first administrator

- [ ] Start the approved Google sign-in verification step from setup.
- [ ] Display the identity to be bound before committing.
- [ ] Use the API's atomic completion operation to consume setup and grant access.
- [ ] Confirm setup cannot be repeated from another browser.

#### ADMIN-T-011 · Sign in after setup

- [ ] Load public bootstrap settings through the shared client.
- [ ] Use the admin origin's Google Identity Services flow.
- [ ] Verify the session cookie is scoped to the current admin host.
- [ ] Handle missing configuration, canceled sign-in, and a regular account denial.

#### ADMIN-T-012 · Clear privileged state

- [ ] Cancel authenticated queries on logout or account change.
- [ ] Remove authorized settings, audit, and user results from memory.
- [ ] Drop stale in-flight results after session changes.
- [ ] Verify a second account cannot see the first account's admin content.

### Shell, navigation, and asynchronous states

#### ADMIN-T-013 · Build the shell

- [ ] Use the shared Dblue theme, sizes, and typography.
- [ ] Compose navigation, page title, breadcrumb, environment badge, and account menu.
- [ ] Keep the shell mounted between management screens.
- [ ] Verify keyboard focus order and small-screen drawer behavior.

#### ADMIN-T-014 · Filter navigation capabilities

- [ ] Render only links permitted by the current session read model.
- [ ] Handle an unauthorized direct route separately from a missing route.
- [ ] Reset navigation state after capability changes.
- [ ] Verify a hidden control is also denied by the backend.

#### ADMIN-T-015 · Bound overview loading

- [ ] Give each overview widget a typed shared query definition.
- [ ] Schedule network work through the bounded page queue.
- [ ] Use precise widget skeletons for cache misses.
- [ ] Check a slow diagnostic card does not block settings navigation.

#### ADMIN-T-016 · Revisit with cached data

- [ ] Reuse retained overview and settings results when authorized.
- [ ] Render fresh values without new requests.
- [ ] Show a small Refreshing label during a stale background fetch.
- [ ] Replace data in place while keeping keyboard focus and scroll stable.

#### ADMIN-T-017 · Handle unavailable data

- [ ] Show useful empty, temporary failure, and permission states.
- [ ] Keep unrelated widgets and navigation usable.
- [ ] Provide bounded retry controls for recoverable requests.
- [ ] Confirm privileges are rechecked after an expired or revoked session.

#### ADMIN-T-018 · Show action progress

- [ ] Use the shared circular pending Button for saves, test sends, and restores.
- [ ] Keep its name and size stable during the request.
- [ ] Prevent additional activation while the action is in flight.
- [ ] Show authoritative response or field errors when it settles.

### Settings inventory and editor layout

#### ADMIN-T-019 · Create the settings index

- [ ] Group settings by Platform, Security, Workspace, Data and Lists, Integrations, and Notifications as applicable.
- [ ] Load the category list only for authorized users.
- [ ] Link directly to category pages or tabs.
- [ ] Check a category with no enabled settings has an appropriate empty state.

#### ADMIN-T-020 · Define field metadata

- [ ] For each setting record stable key, label, description, type, and bounds.
- [ ] Show units and choices where applicable.
- [ ] Include effect timing and permission requirements.
- [ ] Verify the API is the source of accepted validation rules.

#### ADMIN-T-021 · Use input primitives

- [ ] Use Switch for booleans, select for enums, and numeric inputs for bounded values.
- [ ] Use an origin-list editor with explicit additions and removals.
- [ ] Apply Dblue form spacing and labels.
- [ ] Test keyboard operation, long descriptions, and validation hints.

#### ADMIN-T-022 · Set explicit settings defaults

- [ ] Display the current server value and documented configured default.
- [ ] Distinguish read-only state from editable settings.
- [ ] Keep technical invariants out of editable policy controls.
- [ ] Verify the displayed default matches the seeded registry on a clean database.

#### ADMIN-T-023 · Handle security-sensitive changes

- [ ] Classify settings that affect sign-in, configuration scope, or permissions.
- [ ] Show before-and-after values and impact before applying them.
- [ ] Verify approved admins can still access the panel after changes.
- [ ] Exercise high-impact edits only on the authorized target environment.

#### ADMIN-T-024 · Handle optional provider configuration

- [ ] Expose safe public provider values and authorized enablement controls.
- [ ] Keep secret credential inputs in the proper server configuration workflow.
- [ ] Display configured, disabled, or needs-attention status without raw errors.
- [ ] Verify API authorization before enabling a provider.

### Revisions, forms, and audit

#### ADMIN-T-025 · Populate the editing form

- [ ] Read saved values with the current revision.
- [ ] Initialize React Hook Form from the selected authorized values.
- [ ] Keep draft edits independent of background refresh results.
- [ ] Verify a later read does not overwrite unsaved manual input.

#### ADMIN-T-026 · Handle dirty navigation

- [ ] Mark the relevant section as unsaved when value fields change.
- [ ] Offer a discard confirmation when leaving an edited section.
- [ ] Reset the draft to the server response only after a confirmed save.
- [ ] Test browser back, navigation between categories, and closing a dialog.

#### ADMIN-T-027 · Send the change

- [ ] Build the typed request with expected revision and changed values.
- [ ] Include the correct session CSRF value on the write.
- [ ] Prevent repeat submission and display pending feedback.
- [ ] Show the committed revision and invalidate affected authorized queries.

#### ADMIN-T-028 · Handle invalid policy

- [ ] Map API field errors to the corresponding controls.
- [ ] Keep entered values when a recoverable validation fails.
- [ ] Explain the relevant safe bounds and any dependent values.
- [ ] Move focus to the error summary or first invalid field as appropriate.

#### ADMIN-T-029 · Resolve a revision conflict

- [ ] Preserve the operator draft when the API returns a conflict.
- [ ] Show the newer saved value with the proposed draft.
- [ ] Require review before applying against a fresh revision.
- [ ] Verify two operators cannot silently overwrite each other's changes.

#### ADMIN-T-030 · Verify audit association

- [ ] Locate the event corresponding to the saved revision.
- [ ] Show actor, setting key, time, outcome, and safe changed values.
- [ ] Check who can see audit details and restrict private data appropriately.
- [ ] Verify denied and failed edits are recorded according to the audit contract.

### Module-by-module operator checks

#### ADMIN-T-031 · Navigation and tool flags

- [ ] Change one controlled tool's enabled state in staging.
- [ ] Open a workspace launcher under a regular account.
- [ ] Verify the allowed catalog updates on revision refresh.
- [ ] Restore the prior state and confirm direct tool links behave correctly.

#### ADMIN-T-032 · Browser concurrency and freshness

- [ ] Choose an authorized staging scheduler limit and cache policy.
- [ ] Save both values and note the revision.
- [ ] Inspect a controlled page with several data cards.
- [ ] Verify the number of active requests and timing of retained-cache refresh.

#### ADMIN-T-033 · List and payload settings

- [ ] Change the default batch within the configured maximum.
- [ ] Verify infinite-scroll requests obey the revised policy.
- [ ] Try an invalid combination and confirm API validation.
- [ ] Restore the original configuration and check the affected list keeps working.

#### ADMIN-T-034 · Identity and origins

- [ ] Compare the exact current admin and web origins with the approved set.
- [ ] Review a staging provider ID or origin change before applying it.
- [ ] Verify sign-in from both expected hosts and denial from an unknown host.
- [ ] Restore through the normal settings flow if an intended account loses access.

#### ADMIN-T-035 · Email and push settings

- [ ] Set a staging-only enablement and approved delivery limits.
- [ ] Send one authorized test message or notification using test recipients.
- [ ] Review quota and provider status without exposing credentials.
- [ ] Disable the channel again if it is not ready for shared use.

#### ADMIN-T-036 · Drive settings

- [ ] Check the Drive feature is available only when enabled.
- [ ] Use a controlled account to connect and link a private file in the workspace.
- [ ] Verify admin status shows readiness without owning the user's files.
- [ ] Restore disabled behavior if consent, quota, or upload tests fail.

### Audit history and access management

#### ADMIN-T-037 · Read audit lists efficiently

- [ ] Request only visible audit fields and use the cursor hook.
- [ ] Set stable sort and optional category or action filters.
- [ ] Stop scrolling when the API returns a null cursor.
- [ ] Check denied detail fields remain absent from item projections.

#### ADMIN-T-038 · Review audit details

- [ ] Open a detail route only under an allowed audit capability.
- [ ] Handle deleted actors and removed tools with neutral labels.
- [ ] Display timestamps in the selected format with timezone when useful.
- [ ] Avoid showing credentials, tokens, or raw provider payloads.

#### ADMIN-T-039 · Manage access deliberately

- [ ] Identify the API capability used for a role update.
- [ ] Show the target identity and proposed grants before confirmation.
- [ ] Use required revision or concurrency checks.
- [ ] Test unauthorized grants and protection for the last recoverable admin.

#### ADMIN-T-040 · Test role revocation

- [ ] Create two authorized accounts with different capabilities.
- [ ] Revoke a restricted capability in staging and refresh the target session.
- [ ] Confirm a warm admin route and direct API attempt both lose privilege.
- [ ] Keep the resulting audit evidence visible to an independent authorized account.

#### ADMIN-T-041 · Restore an earlier setting

- [ ] Open the authorized audit record with an approved old value.
- [ ] Show the pending restoration diff and current revision.
- [ ] Apply the restore through the same validated settings endpoint.
- [ ] Confirm the new effective value and new audit event.

#### ADMIN-T-042 · Investigate an unexpected change

- [ ] Find the documented setting key and current environment.
- [ ] Compare the current and previous revisions by actor and timestamp.
- [ ] Check browser and server freshness before retrying or restoring.
- [ ] Record the verified outcome with safe request IDs.

### Diagnostics and integration recovery

#### ADMIN-T-043 · Expose readiness checks

- [ ] Display whether each integration is enabled and configured.
- [ ] Use API judgments or recorded test outcomes for readiness.
- [ ] Avoid disclosing credential strings, existence details beyond permissions, or provider internals.
- [ ] Verify a provider outage does not stop ordinary settings reads.

#### ADMIN-T-044 · Run an authorized test send

- [ ] Choose an allowlisted template and approved test recipient or device.
- [ ] Confirm environment and recipient before requesting delivery.
- [ ] Observe pending, success, rejection, and unknown outcome states.
- [ ] Verify one operator action produces the intended audit record.

#### ADMIN-T-045 · Handle ambiguous sends

- [ ] Display an unknown result when provider acceptance cannot be determined.
- [ ] Use recorded provider identifiers where authorized.
- [ ] Avoid encouraging blind repeat sends after timeout.
- [ ] Verify retry limits and operator guidance with a controlled staging failure.

#### ADMIN-T-046 · Check provider quota incidents

- [ ] Find the correct environment and provider usage dashboard.
- [ ] Compare API request IDs and the safe error classification.
- [ ] Disable the affected optional capability through a permitted settings update if needed.
- [ ] Verify unrelated settings and operators remain unaffected.

#### ADMIN-T-047 · Validate DNS or origin problems

- [ ] Hit the admin health path through the frontend rewrite.
- [ ] Compare with the API's direct health result.
- [ ] Check Cloudflare cached status, HTTPS, and the Google origin list.
- [ ] Record which layer caused the error before changing configuration.

#### ADMIN-T-048 · Recover interrupted setup

- [ ] Inspect the minimal setup availability and approved environment metadata.
- [ ] Check whether the transaction completed and the admin session can sign in.
- [ ] Use the documented authorized restart path while still uninitialized.
- [ ] Confirm old secrets or partial sessions cannot grant access.

### Accessibility, testing, and release

#### ADMIN-T-049 · Run component coverage

- [ ] Test dynamic form controls, local validation, conflicts, and permission layouts.
- [ ] Test pending buttons, shape-matched skeletons, and cached refresh labels.
- [ ] Use synthetic fixtures at multiple viewport sizes.
- [ ] Verify token, font, and spacing parity with the shared specimen.

#### ADMIN-T-050 · Run admin browser coverage

- [ ] Exercise bootstrap in an isolated environment and ordinary OAuth login in staging.
- [ ] Test non-admin denial, saved settings, conflict recovery, and audited restoration.
- [ ] Verify browser back during dirty edits and session expiry during a save.
- [ ] Use fresh live checks and sanitize browser traces.

#### ADMIN-T-051 · Verify keyboard and screen reader flow

- [ ] Tab through navigation, all field controls, and save actions.
- [ ] Check labels, errors, polite status messages, and focus restoration.
- [ ] Verify destructive confirmation is understandable without color.
- [ ] Record findings and apply fixes to the shared primitives first.

#### ADMIN-T-052 · Review deployed protections

- [ ] Check the source commit, Vercel admin project, and intended API target.
- [ ] Verify API responses bypass Cloudflare cache on the public admin domain.
- [ ] Attempt direct access with a normal account and an expired session.
- [ ] Confirm protected settings are never included in the static bundle.

#### ADMIN-T-053 · Perform production acceptance

- [ ] Confirm initial settings revision and admin privileges using an authorized operator.
- [ ] Use a preapproved reversible change or verify a read-only configuration smoke.
- [ ] Check the audit outcome and restore if the smoke changed state.
- [ ] Record deployment, host, revision, and verification without private details.

#### ADMIN-T-054 · Exercise admin rollback

- [ ] Recover a broken admin release in staging using a compatible prior deployment.
- [ ] Verify it still understands the current settings and auth contract.
- [ ] Confirm permissions and audit history remain accessible.
- [ ] Document the point where a forward fix is required.

### Admin verification checkpoints

```powershell
pnpm --filter @dblue/admin dev
pnpm exec turbo run lint typecheck test:unit build --filter=@dblue/admin
curl.exe -i http://localhost:5174/api/v1/health
```

- [ ] Verify anonymous, regular-user, permitted admin, and recently revoked admin states in separate browser sessions. Keep authorization assertions in API tests as well as UI tests.
- [ ] Run the settings save and restore sequence in staging. For each request, record the starting revision, result, next revision, settings consumer, and corresponding sanitized audit event.
- [ ] For conflict tests, load the same settings view in two sessions, save from the first, submit a different draft from the second, and confirm the second operator can review without losing the draft.
- [ ] Compare rollout results against the staging API and web smoke checks before assigning production readiness.

## Traceability and verification strategy

Map the proposed verification IDs to actual approved requirement IDs and executable tasks before G3. These are expected outcomes. Initial evidence status is `NOT_RUN`. Record actual commands, revision, environment, exit status, sanitized evidence and outcome in `TEST_REPORT.md` using root §15.6.

| Verification | Acceptance area | Reference tasks | Environment | Expected result |
| --- | --- | --- | --- | --- |
| `ADMIN-TC-001` | Restricted setup and account isolation | ADMIN-T-001, ADMIN-T-002, ADMIN-T-007, ADMIN-T-008, ADMIN-T-009, ADMIN-T-010, ADMIN-T-011, ADMIN-T-012 | Isolated setup and staging | Bootstrap can be consumed once, normal sign-in remains available, and unauthorized users see no private data |
| `ADMIN-TC-002` | Typed settings and revision handling | ADMIN-T-019, ADMIN-T-020, ADMIN-T-021, ADMIN-T-022, ADMIN-T-023, ADMIN-T-024, ADMIN-T-025, ADMIN-T-026, ADMIN-T-027, ADMIN-T-028, ADMIN-T-029, ADMIN-T-030 | Two authorized browser sessions | Invalid inputs show useful errors, one concurrent edit conflicts, and saves attach audit evidence |
| `ADMIN-TC-003` | Runtime propagation across modules | ADMIN-T-031, ADMIN-T-032, ADMIN-T-033, ADMIN-T-034, ADMIN-T-035, ADMIN-T-036 | Approved staging settings | One reversible settings change reaches intended consumers with no deployment |
| `ADMIN-TC-004` | Audit, permissions and recovery | ADMIN-T-037, ADMIN-T-038, ADMIN-T-039, ADMIN-T-040, ADMIN-T-041, ADMIN-T-042, ADMIN-T-048, ADMIN-T-054 | Isolated audit and operator drill | Revocation takes effect, authorized restore creates a new revision, and setup or code recovery preserves access |
| `ADMIN-TC-005` | Delivery, accessibility and diagnostics | ADMIN-T-043, ADMIN-T-044, ADMIN-T-045, ADMIN-T-046, ADMIN-T-047, ADMIN-T-049, ADMIN-T-050, ADMIN-T-051, ADMIN-T-052, ADMIN-T-053 | Browser and accepted staging provider tests | Accessible controls, authorized diagnostics and deployment isolation meet verification requirements |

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
