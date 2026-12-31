# 11 · Web Workspace Implementation Runbook

Build the React workspace in `apps/web` using the [Web Rulebook](07-web-rulebook.md) and [Dblue Design System](08-design-system.md). Start with the platform shell, shared components, and one fixture-backed tool or thin platform flow to prove the architecture. Read the [overall setup](09-overall-setup-runbook.md) for infrastructure, [API implementation](10-api-implementation-runbook.md) for contracts, and [admin implementation](12-admin-implementation-runbook.md) for editable policy.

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

## Phase 0 · ADMIN-PH-00 · Inspect existing patterns and define the first release

- [ ] Review the closest working screen and any established router and provider order, shared variants, request hooks, constants, and fixtures. List the existing components the first release can reuse and the gaps that require new shared primitives.
- [ ] Confirm the required flows. A signed-out user opens the workspace, signs in, sees their launcher, opens a tool, switches tabs, revisits a cached page, and signs out. An expired session and a disabled tool produce useful recovery screens.
- [ ] Agree on route families with the Vercel rewrite plan. Use `/` for the launcher, `/sign-in` for sign-in, and `/apps/<tool-id>` for tools. Add scoped rewrites when introducing a new top-level route family.
- [ ] Record the core API inputs and output fields each screen needs. Verify that the list field projections, cursor contract, settings read models, session handling, and standard API errors are supported before implementing page-level behavior.

## Phase 1 · ADMIN-PH-01 · Create the web app and development path

- [ ] Create the React TypeScript app in `apps/web`, with `package.json` named `@dblue/web`, Vite entry point, React and Tailwind plugins, and scripts `dev`, `build`, `lint`, `typecheck`, and `test:unit`. Keep build output at `dist/`. [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite) · [Tailwind with Vite](https://tailwindcss.com/docs/installation/using-vite)
- [ ] Link `packages/ui`, `packages/api-client`, and `packages/constants` through the workspace. Add React Router, Zustand, TanStack Query, React Hook Form, and Lucide where first used. Use one root lockfile and one shared UI dependency version per frontend.
- [ ] Add `src/app` for router, shell, providers and workspace store. Keep route-level screens in feature folders and fixed-path public assets in `public/`. Configure a local Vite `/api/*` proxy to the local API and verify a request to `/api/v1/health` returns JSON through the frontend origin.
- [ ] Add `apps/web/vercel.json` with host-specific API rewrites before scoped SPA fallbacks. Test direct reload of an app route, API 404 behavior, static asset paths, and `/firebase-messaging-sw.js` when that integration is enabled.
- [ ] Run `pnpm --filter @dblue/web dev` and `pnpm exec turbo run build --filter=@dblue/web`. Inspect the bundle for application secrets and custom `VITE_*` values. Fetch runtime public configuration through the agreed API bootstrap route. [Vite environment variables](https://vite.dev/guide/env-and-mode)

## Phase 2 · ADMIN-PH-02 · Build and verify shared design foundations

- [ ] Implement the design system's exact semantic color tokens, text styles, geometry, shadows, elevations, and motion in `packages/ui`. Map tokens to Tailwind utilities and import one theme into web and admin. Keep raw token values in the theme package.
- [ ] Add Instrument Sans and IBM Plex Mono as licensed, self-hosted WOFF2 assets. Keep license notices. Verify fonts load in a production build, weights render correctly, font fallback preserves layout, and mono content is used for the documented cases.
- [ ] Build shared button, icon button, focus ring, form fields, tooltip, menu, command palette primitive, dialog, sheet, tab, card, badge, skeleton, alert, and empty state as consumers need them. Use shadcn/ui components as the starting primitives and apply the Dblue tokens and dimensions.
- [ ] Implement the shared pending Button state with a circular indicator and stable label, size, and focus behavior. Add reusable skeleton primitives for text, rows, panels, images, and controls. Verify normal, hover, focus-visible, disabled, pressed, pending, and error states.
- [ ] Add a development specimen showing representative components at desktop, medium, and compact sizes. Exercise keyboard focus, long labels, wrapping, disabled text, reduced motion, and disclosure behaviors. Use the specimen for admin and web consistency reviews.

## Phase 3 · ADMIN-PH-03 · Build the workspace shell and catalog

- [ ] Implement the desktop rail, optional secondary navigation, top bar, persistent open-tool strip, and independent content canvas using the design system dimensions. Implement the medium navigation sheet and compact workspace drawer. Verify the shell works at the chosen breakpoint boundaries.
- [ ] Add app providers once at the workspace root. Keep the shell mounted while routes change. Set meaningful route titles, land focus deliberately on page navigation, and provide visible keyboard focus on the rail, tabs, and launcher.
- [ ] Define a typed `tool-registry.ts` with stable IDs, names, routes, categories, icons, and lazy loaders. Keep built-in route definitions in code. Apply enabled-state and permissions from the signed-in API read model before showing or entering a tool.
- [ ] Build catalog search with accessible input, keyboard selection, no-results state, and a clear search action. Use recent tools and favorites supplied by authorized endpoints. Ensure a stale or missing catalog entry cannot route to a different tool.
- [ ] Use Zustand for open tabs, ordering, rail preferences, and cross-screen UI state. Derive the active tool from the route. Handle opening an already-open tool, closing the current or last tab, browser back/forward, and direct tool URLs. Scope any persisted UI preferences by account and clean up on logout.
- [ ] Define a draft policy per tool. Keep unsaved changes in that feature, show an exit confirmation when warranted, and release resources when the feature closes. Verify tab switching preserves intended context without keeping inactive heavy views mounted.

## Phase 4 · ADMIN-PH-04 · Connect sign-in, bootstrap, and the API client

- [ ] Create a single shared relative HTTP client with typed responses and a consistent problem response parser. Pass request abort signals, include the session CSRF header on protected writes, and handle request IDs for troubleshooting. Avoid generic automatic retries for mutations.
- [ ] Load public bootstrap configuration independently of the section request queue. Start Google Identity Services only once the client ID for the current origin is available. Show a sign-in fallback if that bootstrap or Google script fails. Pass the verified flow inputs to the API, and handle the session cookie through browser requests.
- [ ] Load session and workspace read models once through the shared root query client. Keep protected queries disabled until session resolution. Redirect to sign-in for expired sessions and restore a safe same-origin return route when appropriate.
- [ ] Implement logout so it cancels protected queries, clears account-scoped TanStack Query entries and Zustand state, and removes scoped persisted preferences where needed. Avoid showing the previous account's data during the next account's first render.
- [ ] Test cold load, signed-out load, sign-in on the actual staging hostname, denial, popup or script failure, expiry mid-navigation, logout with a pending request, and account switching. Confirm the browser never receives the admin, SMTP, or database credentials.

## Phase 5 · ADMIN-PH-05 · Build the request queue and shared state flow

- [ ] Keep UI state in Zustand, server responses in TanStack Query, shareable navigation or filters in the URL, and ephemeral input in React or React Hook Form. Avoid making copies of server records in component state or a second store.
- [ ] Define reusable typed query-key factories and options. Include the resource, relevant account/session scope, filters, projection, sort, and batch size. Normalize equivalent filters and field order where it avoids duplicate entries. Use the same key and response shape when two cards consume the same data.
- [ ] Implement one route-level scheduler for automatic network jobs. Start with the admin-configured two- or three-request limit. Enqueue actual network work inside the query function, after a consumer subscribes. Fresh cache hits should add zero jobs. Start high-priority visible sections first and schedule below-the-fold sections when they approach the viewport.
- [ ] Release slots on success, failure, or cancellation. Pass the query abort signal through the queue and HTTP client. Remove queued jobs for abandoned routes. Preserve a shared in-flight fetch while it still has consumers. Keep bootstrap and session queries on an independent path so the queue can receive its policy.
- [ ] Test the schedule with controlled delayed responses. Confirm the first two or three sections start, later sections wait, a slot opens on failure, and identical queries use one network request. Confirm navigating away cancels abandoned work and opening another page cannot display stale responses from the previous route. [TanStack Query cancellation](https://tanstack.com/query/latest/docs/framework/react/guides/query-cancellation)

## Phase 6 · ADMIN-PH-06 · Implement cache lifetimes and loading states

- [ ] Read named freshness and retention categories from the signed-in settings read model. Configure `staleTime` and `gcTime` for each query class. Use longer retention for shared navigation and stable catalog configuration. Keep private caches in memory. Persist only scoped, explicitly public bootstrap/catalog data if it adds measurable value. [TanStack Query defaults](https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults)
- [ ] On an initial cache miss, show a skeleton matching the section's final layout. Render fresh cache immediately on revisit. When stale data remains in cache, keep it visible during the background refresh and show a small **Refreshing…** label beside the affected heading.
- [ ] On a successful refresh, replace cached values in place, clear the label, and keep layout, focus, and scroll stable. On a temporary failure, retain previously authorized data and show a low-emphasis retry action. Clear or hide private data if the session or permission is revoked.
- [ ] Keep loading indicators on buttons and skeletons in content. Preserve button accessible names during pending actions. Test that an empty response renders an empty state, a failure with no data renders an error, and an appended page shows row skeletons only for the new batch.
- [ ] Verify cached navigation is reused after moving between tools. Change a setting through admin, let the revision revalidate within its configured window, and verify navigation, queue policy, or data lifetime updates without reloading a build.

## Phase 7 · ADMIN-PH-07 · Implement list, filter, form, and detail patterns

- [ ] Request list fields the screen needs, such as `id,name,date,status`, and request detail-only values on the detail route. Include API filters and sorts as typed parameters. Send encoded values through the shared API client.
- [ ] Build a reusable infinite-list hook around `useInfiniteQuery`. Load one initial batch and observe the list boundary to request the next cursor. Allow one next request at a time. Stop at `nextCursor: null`. Keep the batch size consistent, omit total-count and page-number chrome, and preserve focus after append.
- [ ] Add a keyboard-operable load or retry action if the observer cannot progress. Change filters and sort by starting a new cursor sequence. Verify no duplicate rows during immediate scroll, slow requests, or filter changes. Measure long lists before introducing virtualization. [TanStack infinite queries](https://tanstack.com/query/latest/docs/framework/react/guides/infinite-queries)
- [ ] Build forms with labeled controls, local feedback, API field-error mapping, and a shared pending Button. Keep the user's input on recoverable errors. Invalidate affected queries when the write is confirmed. Use optimistic updates where rollback and ownership are predictable.
- [ ] Check table and card layouts at narrow widths, long names, keyboard-only navigation, and text zoom. Use valid headings and semantic names, and verify contrast, reduced motion, and focus with axe-core and manual testing. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## Phase 8 · ADMIN-PH-08 · Add Drive and push flows behind enabled settings

- [ ] Implement a labeled file picker and keyboard alternative to drop. Ask for `drive.file` access when the user initiates an upload. Keep the token in memory and upload file bytes directly to the user's Drive. Use resumable transfer for larger or unreliable uploads. [Google browser authorization](https://developers.google.com/identity/oauth2/web/guides/use-token-model) · [Drive uploads](https://developers.google.com/workspace/drive/api/guides/manage-uploads)
- [ ] Show transfer progress, cancel/retry, revoked access, and quota states. Send the Drive reference to the API for validation and linking. Show success after linking succeeds. Provide distinct unlink and delete actions when supported.
- [ ] Add notification settings and request browser permission only after explicit opt-in. Use public configuration delivered by the API. Serve the messaging worker at its expected path and keep it out of CDN stale caching. Register or remove the device token through the signed-in API. [FCM web setup](https://firebase.google.com/docs/cloud-messaging/web/get-started)
- [ ] Verify disabled feature behavior, unsupported browsers, denied permission, sign-out during an upload, and cache isolation across two accounts.

## Phase 9 · ADMIN-PH-09 · Verify, deploy, and release the workspace

- [ ] Run unit, component, accessibility, and Playwright tests. Include direct route reload, tab order and close behavior, field projection, cache revisit and background refresh, per-section failure, signed-out and expired routes, permission denial, and logout cleanup.
- [ ] Run `pnpm exec turbo run build lint typecheck test:unit --filter=@dblue/web`. Run live browser checks fresh. Inspect bundle output for lazy tool chunks, public asset reachability, secrets, and unexpected base-route dependencies.
- [ ] Deploy to the web Vercel project. Verify staging and production point to their matching API, Cloudflare serves versioned assets, private JSON bypasses cache, and SPA HTML and service worker update. Check first load under a throttled network to observe skeleton and queue behavior.
- [ ] Capture representative screenshots and a deployed smoke result with the design-system states and critical workflows. If a regression appears, identify the browser, CDN, frontend, or API layer before rolling back. Confirm the prior frontend works with the currently deployed API contract.

## Screen-by-Screen Acceptance Matrix

| Screen or interaction | Verification procedure |
| --- | --- |
| Fresh launcher | Clear the test account's browser state. Open `/`, verify the shell appears, visible sections load independently, and each missing dataset has a shape-matched skeleton. Compare desktop, medium, and compact screenshots to the Dblue specimen. |
| Catalog and tool route | Search for a seeded tool. Open it by keyboard and then by direct URL. Reload, navigate back, and close and reopen the tab. Verify visible naming, route mapping, enabled-state checks, and correct focus. |
| Cached revisit | Visit a loaded page, navigate elsewhere, and return within freshness. Assert no new request. Repeat with stale retained cache and a delayed response. Assert existing data appears immediately, the subtle label shows, and new data replaces values without a layout reset. |
| Queue and partial errors | Use five independent sections with a configured limit of two. Confirm active requests never exceed two, intentionally fail one, and verify the next request still starts. Confirm the failed section can retry while the other four remain usable. |
| List and detail | Start with one batch, scroll twice, and check the selected fields and total request count. Reach `nextCursor: null` and verify further scrolling triggers no fetch. Open a detail row and assert its extra fields are retrieved through the detail request. |
| Form and button | Trigger a delayed write, verify circular button progress and stable dimensions, then double-activate and check a single intended write. Trigger a field-level API error, preserve the draft, then correct and submit it. |
| Account isolation | Switch from an account with populated private queries to another account while one request is pending. Inspect routes and state for a brief flash of the first account's data. Repeat with revoked access during a refresh. |
| Integration states | With approved test identities, complete a Drive upload and one FCM opt-in. Exercise full quota, denied permission, revoked access, and unsupported browser states. Check the service worker registers and receives the latest deployed script. |

## Detailed Execution Checklist

Use these checklists while performing the phases above. Track execution status and verification in the canonical records after the plan is approved.

### Inventory and local boot

#### ADMIN-T-001 · Review nearest precedents

- [ ] Locate the closest shell, settings screen, query definition, and form implementation.
- [ ] Compare the planned change to the API contract and the design specimen.
- [ ] List shared primitives already available for reuse.
- [ ] Record any actual pattern gap before adding an abstraction.

#### ADMIN-T-002 · Identify release flows

- [ ] List sign-in, launcher, tool entry, tab switching, cache revisit, and logout.
- [ ] Map each flow to routes, queries, shared components, and test fixtures.
- [ ] Identify denied, missing, empty, and offline states for each route.
- [ ] Keep the first tool fixture small enough to isolate platform behavior.

#### ADMIN-T-003 · Create the Vite package

- [ ] Use apps/web with the agreed @dblue/web manifest name.
- [ ] Add the Vite, React, and Tailwind integration and matching TS configuration.
- [ ] Declare public package dependencies in the workspace manifest.
- [ ] Run the package build and inspect dist before configuring Vercel.

#### ADMIN-T-004 · Configure local rewrite

- [ ] Set the local web and API ports used in the README.
- [ ] Forward relative /api requests via the Vite proxy.
- [ ] Request /api/v1/health through the browser origin.
- [ ] Check that a missing API route returns an API error instead of SPA HTML.

#### ADMIN-T-005 · Initialize router tests

- [ ] Mount the route tree in an isolated browser router fixture.
- [ ] Test /, /sign-in, and a direct /apps route.
- [ ] Test back navigation and an unknown client route.
- [ ] Confirm the connected Vercel fallback handles the same route families.

#### ADMIN-T-006 · Check public configuration

- [ ] Remove application settings injected through custom VITE variables.
- [ ] Load safe runtime settings from the API bootstrap endpoint.
- [ ] Validate missing bootstrap configuration without exposing provider internals.
- [ ] Build once and verify an admin setting changes behavior without rebuilding.

### Design foundation

#### ADMIN-T-007 · Adopt semantic tokens

- [ ] Import the token package in the Vite CSS entry point.
- [ ] Map base, focus, transition, and semantic colors to Tailwind defaults.
- [ ] Check for ad hoc hex values and spacing in views.
- [ ] Compare representative controls to the dimensions in the design system.

#### ADMIN-T-008 · Load typography correctly

- [ ] Install the licensed Instrument Sans and IBM Plex Mono assets.
- [ ] Use the specified weights, line heights, and tracking.
- [ ] Check fallback text keeps reasonable layout while fonts load.
- [ ] Record production font requests and verify the assets are reachable.

#### ADMIN-T-009 · Standardize button states

- [ ] Implement shared sizes and visual intents in one primitive.
- [ ] Keep text and geometry stable when circular progress appears.
- [ ] Provide pending, disabled, pressed, hover, and focus-visible states.
- [ ] Test keyboard activation and verify repeated activation does not repeat a write.

#### ADMIN-T-010 · Create reusable skeletons

- [ ] Build text, icon, row, card, and media placeholder primitives.
- [ ] Compose skeletons from each final layout's structure and breakpoints.
- [ ] Keep shape markup decorative while announcing region loading appropriately.
- [ ] Verify layout shifts are small when loaded content replaces the skeleton.

#### ADMIN-T-011 · Create shared overlays

- [ ] Reuse shadcn primitives for menus, drawers, dialogs, and popovers.
- [ ] Apply the specified focus ring, layers, geometry, and motion tokens.
- [ ] Handle Escape, trigger focus restoration, and viewport collision.
- [ ] Test keyboard-only opens, selection, dismissal, and focus recovery.

#### ADMIN-T-012 · Build a component specimen

- [ ] Create a controlled view that shows all shared state variants.
- [ ] Test short and long content at three representative widths.
- [ ] Capture images after fonts load in a deterministic browser fixture.
- [ ] Use the same specimen for web and admin review.

### Workspace and tool lifecycle

#### ADMIN-T-013 · Construct persistent shell

- [ ] Mount providers and navigation once near the root.
- [ ] Compose desktop rail, secondary navigation, top bar, and tool tabs.
- [ ] Collapse or move navigation at the documented breakpoints.
- [ ] Verify tool transitions preserve shell state and focus.

#### ADMIN-T-014 · Register a tool

- [ ] Assign a stable ID, label, icon, and route.
- [ ] Place screen and state code inside its feature folder.
- [ ] Use a lazy import for the registration's route component.
- [ ] Test launch, direct URL, and unavailable state for the same ID.

#### ADMIN-T-015 · Build launcher ordering

- [ ] Use a stable, readable ordering for pinned, recent, and all tools.
- [ ] Handle missing metadata and no enabled tools.
- [ ] Keep search state shareable only when safe.
- [ ] Verify disabled tools do not remain launchable from stale launcher results.

#### ADMIN-T-016 · Model open tabs

- [ ] Store ordered open IDs and relevant UI preferences in Zustand.
- [ ] Derive active tool from the route.
- [ ] Reuse the existing tab when opening the same tool again.
- [ ] Test closing current, background, and last tabs.

#### ADMIN-T-017 · Handle feature lifetimes

- [ ] Specify what each tool retains when hidden or closed.
- [ ] Prompt when closing a view would lose an unsaved draft.
- [ ] Release timers, listeners, observers, and media on completion or disposal.
- [ ] Check reopening preserves only the intended state.

#### ADMIN-T-018 · Handle history and deep links

- [ ] Route search selection and tab changes through the router.
- [ ] Restore selected tab when using browser back and forward.
- [ ] Reload nested feature URLs through the deployed host.
- [ ] Check forbidden or disabled deep links show a meaningful recovery action.

### Identity and browser transport

#### ADMIN-T-019 · Bootstrap order

- [ ] Start public bootstrap before mounting protected data queries.
- [ ] Expose a recoverable error if safe provider configuration is missing.
- [ ] Resolve session separately from the ordinary page queue.
- [ ] Allow independent public UI controls to render during bootstrap.

#### ADMIN-T-020 · Google sign-in control

- [ ] Initialize Google Identity Services with the runtime origin's approved client ID.
- [ ] Avoid repeated script initialization across route transitions.
- [ ] Send credential material only through the approved sign-in flow.
- [ ] Check canceled or blocked sign-in can be retried without stale credentials.

#### ADMIN-T-021 · Session restoration

- [ ] Fetch current session through the same-origin client.
- [ ] Pause protected queries until authentication state is known.
- [ ] Use only same-origin validated return routes after sign-in.
- [ ] Check an expired session cannot flash signed-in content after reload.

#### ADMIN-T-022 · Shared HTTP client

- [ ] Centralize relative paths, JSON parsing, problem parsing, and response headers.
- [ ] Send the applicable session CSRF token on protected writes.
- [ ] Pass abort signals through every request layer.
- [ ] Surface user-friendly errors while retaining request IDs for troubleshooting.

#### ADMIN-T-023 · Account change cleanup

- [ ] Cancel existing account-scoped queries before switching identity.
- [ ] Clear cache entries and per-account Zustand data.
- [ ] Detach relevant notification or integration state per API policy.
- [ ] Verify the next account sees its own empty, loading, or completed state.

#### ADMIN-T-024 · Protected route behavior

- [ ] Use session capabilities to guide which links are available.
- [ ] Treat the API response as authoritative for access decisions.
- [ ] Provide sign-in, missing-tool, and forbidden screens with clear recovery paths.
- [ ] Verify links and direct URLs respect account permissions.

### Query state and queue

#### ADMIN-T-025 · Define canonical query keys

- [ ] Include the resource, account scope, projection, filters, and sort where applicable.
- [ ] Normalize equivalent selected field sets and search inputs.
- [ ] Use the same key for consumers with the same contract.
- [ ] Mount two consumers of a fresh shared query and verify neither starts a duplicate network request.

#### ADMIN-T-026 · Separate stores

- [ ] Keep fetched records in TanStack Query.
- [ ] Keep shared UI state such as tabs in Zustand.
- [ ] Keep transient form state locally in its feature.
- [ ] Verify an API mutation invalidates its query keys instead of updating two unrelated stores.

#### ADMIN-T-027 · Schedule real fetches

- [ ] Place the queue inside the shared fetch path rather than the component render path.
- [ ] Render a fresh cached result immediately without using a network slot.
- [ ] Start the configured number of active jobs and enqueue the remainder.
- [ ] Trace an initial page mount with more sections than available slots.

#### ADMIN-T-028 · Prioritize visible work

- [ ] Use priorities for visible content, user-triggered work, and prefetch.
- [ ] Observe below-the-fold sections close to the viewport.
- [ ] Avoid permanently starving lower-priority work on stable screens.
- [ ] Verify viewport scroll moves the required section into the active queue.

#### ADMIN-T-029 · Cancel and release

- [ ] Pass AbortSignal from the query through the queue and transport.
- [ ] Remove pending jobs after route or filter invalidation.
- [ ] Release started slots on fulfillment, rejection, or cancellation.
- [ ] Test that a shared job survives while an authorized subscriber still needs it.

#### ADMIN-T-030 · Apply scheduler settings revisions

- [ ] Read concurrency policy through the session-scoped settings query.
- [ ] Lower concurrency without abruptly canceling already valid work.
- [ ] Use the updated bound when choosing the next job.
- [ ] Verify a staging settings edit changes future request grouping.

### Cache and loading behavior

#### ADMIN-T-031 · Define cache categories

- [ ] Map navigation, catalog, and volatile records to their settings categories.
- [ ] Use separate freshness and unused retention values.
- [ ] Select bounded defaults that work if optional browser policy is unavailable.
- [ ] Record how a category can be changed by an admin.

#### ADMIN-T-032 · Fresh cache revisit

- [ ] Open the route and resolve all selected queries.
- [ ] Navigate away and return before freshness expires.
- [ ] Confirm cached results render immediately and no request starts.
- [ ] Verify no skeleton or refresh label appears during a fresh revisit.

#### ADMIN-T-033 · Stale cache revisit

- [ ] Advance beyond freshness while retaining the query in cache.
- [ ] Return and render the existing layout and values immediately.
- [ ] Show a low-emphasis Refreshing label beside the affected heading.
- [ ] Verify replacement data arrives in place and clears the label.

#### ADMIN-T-034 · Expired or cleared cache

- [ ] Let the unused cache entry expire or clear it intentionally.
- [ ] Return to the route and observe only the missing sections skeletonize.
- [ ] Verify the shell and retained navigation do not reset unnecessarily.
- [ ] Check the first successful response transitions to the completed shape.

#### ADMIN-T-035 · Refresh failure

- [ ] Make the staging API return an authorized temporary failure.
- [ ] Keep available data and scroll position visible.
- [ ] Offer a quiet retry and clear the refreshing cue on settlement.
- [ ] Replace cached protected content if the failure reflects logout or revoked authorization.

#### ADMIN-T-036 · Persistent browser safety

- [ ] Persist only approved non-sensitive public configuration or catalog data.
- [ ] Version persisted payloads and reject unsupported revisions.
- [ ] Keep account-specific navigation and responses scoped in memory.
- [ ] Inspect storage after logout and account switching.

### Lists, forms, and interaction

#### ADMIN-T-037 · Select the visible fields

- [ ] Record which fields are needed to show a row and support its actions.
- [ ] Send the approved fields explicitly in the URL query.
- [ ] Fetch richer details only after opening the detail route.
- [ ] Test that optional hidden columns are not required by the list component.

#### ADMIN-T-038 · Implement infinite query

- [ ] Request the first batch at route entry through the shared hook.
- [ ] Observe a stable boundary and request only the next cursor.
- [ ] Ignore repeated triggers while one next batch is pending.
- [ ] Stop when nextCursor is null and assert no further network calls.

#### ADMIN-T-039 · Handle filter changes

- [ ] Treat each supported sort, filter, and field shape as a distinct query.
- [ ] Reset cursor and list scroll logically when the filter changes.
- [ ] Abort or ignore superseded result ordering.
- [ ] Verify a slow old filter does not overwrite the currently selected results.

#### ADMIN-T-040 · Render list recovery

- [ ] Keep existing rows during a next-batch error.
- [ ] Add an accessible retry or manual load control.
- [ ] Use new-row skeletons only where items are appending.
- [ ] Keep focus stable and announce newly loaded results appropriately.

#### ADMIN-T-041 · Validate forms

- [ ] Use visible labels and associate inline errors with input controls.
- [ ] Separate local input constraints from server-validation rules.
- [ ] Preserve edits after a recoverable rejection.
- [ ] Confirm API policy errors map to the right fields.

#### ADMIN-T-042 · Commit mutations

- [ ] Use a pending Button for submitting and retrying writes.
- [ ] Prevent accidental duplicate submission.
- [ ] Invalidate affected list and detail keys after success.
- [ ] On optimistically rendered changes, prove rollback returns to the prior state.

### Integrations and browser permissions

#### ADMIN-T-043 · Drive entry action

- [ ] Let the user choose a file or keyboard-operable picker.
- [ ] Request only the provider scope needed at that moment.
- [ ] Check the upload target remains tied to the current account.
- [ ] Show clear canceled and denied states when consent does not complete.

#### ADMIN-T-044 · Drive transfer lifecycle

- [ ] Upload file bytes directly to the user's Drive account.
- [ ] Abort or resume supported transfers after a recoverable interruption.
- [ ] Show transfer progress and verify the link mutation independently.
- [ ] Treat an upload with a failed link as an explicit recoverable state.

#### ADMIN-T-045 · Drive private access

- [ ] Open permitted files through Drive's authorized path.
- [ ] Distinguish opening, unlinking, and a supported delete operation.
- [ ] Show a reconnect action for revoked authorization.
- [ ] Switch accounts and verify an unrelated file cannot be opened.

#### ADMIN-T-046 · Push opt-in

- [ ] Show a clear notification preference and request permission after intent.
- [ ] Load public Firebase values through runtime configuration.
- [ ] Register the device through the authenticated API.
- [ ] Verify denied or unsupported states leave the rest of the workspace usable.

#### ADMIN-T-047 · Worker deployment

- [ ] Serve the messaging worker from its expected stable path.
- [ ] Verify it remains outside SPA fallbacks and long-lived CDN caching.
- [ ] Check update behavior using a new preview release.
- [ ] Confirm it does not store authenticated API responses.

#### ADMIN-T-048 · Provider opt-out and recovery

- [ ] Remove the subscribed token according to sign-out or opt-out policy.
- [ ] Verify a revoked device no longer receives test notifications.
- [ ] Keep secret diagnostics out of browser alerts.
- [ ] Hide optional controls when the provider is disabled.

### QA and release

#### ADMIN-T-049 · Responsive visual review

- [ ] Check desktop, medium, and compact breakpoints with actual content.
- [ ] Use long labels, narrow cards, and zoom to surface overflow.
- [ ] Compare focus, skeleton, and pending states to the Dblue specimen.
- [ ] Capture only synthetic data in screenshots.

#### ADMIN-T-050 · Manual accessibility pass

- [ ] Navigate all critical flows by keyboard.
- [ ] Test focus order, meaningful names, contrast, and reduced motion.
- [ ] Check status indicators and alerts with assistive technology.
- [ ] Record and fix defects before marking the release ready.

#### ADMIN-T-051 · Browser automation

- [ ] Test direct routes, sign-in state, tabs, queue, cache, lists, and mutations.
- [ ] Use controlled timing and fixtures for cache and concurrency assertions.
- [ ] Add error-path checks for temporary failures and session revocation.
- [ ] Keep live environment tests out of cached task outputs.

#### ADMIN-T-052 · Vercel deployment check

- [ ] Confirm the branch, package root, build output, and project URL.
- [ ] Run frontend-origin health and protected requests.
- [ ] Verify custom-domain routing and chunk delivery through Cloudflare.
- [ ] Check no staging request reaches production records.

#### ADMIN-T-053 · Runtime settings smoke

- [ ] Change an approved setting in staging admin.
- [ ] Wait for the documented settings refresh window.
- [ ] Observe the corresponding web behavior change in a running deployment.
- [ ] Restore the original setting and verify the revision updates again.

#### ADMIN-T-054 · Recover workspace rollout

- [ ] Classify failure as build, routing, auth, API, or UI caching.
- [ ] Check the previous frontend against the current API contract.
- [ ] Roll back only the affected compatible project when appropriate.
- [ ] Record the failing browser state, safe request ID, and verified correction.

### Browser compatibility and regression drills

#### Input and rendering parity

- [ ] Exercise the launcher and tabs on the supported desktop and mobile browsers with touch, keyboard, and pointer input.
- [ ] Confirm focus remains visible inside scrolled menus and drawers, including when the software keyboard is open.
- [ ] Verify incomplete font downloads, reduced motion, and constrained viewport height do not hide actions.
- [ ] Track rendering issues against the reusable primitive so fixes reach both frontends where applicable.

#### Browser update and recovery

- [ ] Open the workspace in two browser tabs and load a tool in each.
- [ ] Deploy a compatible new frontend release and confirm each tab can continue or recover with a normal reload.
- [ ] Exercise simultaneous sign-out and a protected refresh to verify cached data is cleared when authorization changes.
- [ ] Record the deployed revision and cache headers when investigating outdated HTML, assets, or service workers.

#### Web verification commands

```powershell
pnpm --filter @dblue/web dev
pnpm exec turbo run lint typecheck test:unit build --filter=@dblue/web
curl.exe -i http://localhost:5173/api/v1/health
```

- [ ] In browser DevTools, capture only sanitized network evidence for first load, fresh revisit, stale revisit, and a settings-driven queue limit change.
- [ ] Compare request starts, active count, and completion order. Distinguish actual HTTP requests from query subscriptions when counting cache reuse.
- [ ] Repeat the important flows through a real deployed staging hostname because its cookies, rewrite rules, asset delivery, and Google origin differ from local development.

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
