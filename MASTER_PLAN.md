# Master Plan

| Field | Value |
| --- | --- |
| Revision | `G1-APPROVED-01` |
| Status | G1 approved by the repository owner on 2027-01-01 |
| First tool | **Consistency Tracker** |
| Target | Build and test locally, then verify on invite-only Vercel staging once the owner connects Vercel |
| Execution preference | **Autonomous** within the exact scope and plan approved at G3 |

## Decisions captured from your answers

- Build the platform and a real Consistency Tracker in the first milestone. Use synthetic accounts and tracker records for verification.
- Use local Docker and Docker Compose for the development and test environment. The proposed setup runs PostgreSQL in a local container and starts the apps through the pnpm workspace. Vercel remains the hosted target, with Neon for hosted PostgreSQL.
- Use `master` as the GitHub default and production release branch. Develop on `main` and use it for Vercel integration previews. Release by merging `main` into `master` after approval. The owner will connect Vercel manually. Start with Vercel-provided URLs. Defer Cloudflare activation until a custom domain is available.
- Provider accounts are available per the owner's confirmation. Add provider credentials through secure settings only when each integration needs them. Google sign-in is required in the first milestone. Google Drive, Gmail SMTP, and Firebase Cloud Messaging remain later integration phases.
- Keep the zero-spend requirement, existing stack and design system, and Admin Settings as the source for adjustable application values. Production deployment, real-user sends, production data changes, and public-domain launch remain separate authorization decisions.

## Approved requirements and acceptance criteria

| ID | Requirement | Acceptance criteria |
| --- | --- | --- |
| `DBL-REQ-001` | Reproducible local foundation | On an authorized development machine, start a local PostgreSQL environment with Docker Compose, apply raw SQL migrations, and run the web app, admin app, and NestJS API. Both frontends reach the intended API through their local origins. |
| `DBL-REQ-002` | Invite-only identity and access | An invited Google account can sign in to the workspace. An unauthorized account cannot access private data or admin operations. A verified first admin can complete restricted setup once. Sessions and cached private data are cleared on logout or account switch. |
| `DBL-REQ-003` | Workspace launcher and tabs | A signed-in user can launch the Consistency Tracker, open it through a direct URL, and switch between the launcher and tool without losing their intended place. Refreshing a supported route restores the right screen. |
| `DBL-REQ-004` | Create and maintain shared trackers | A user can create, rename, and archive a tracker. A tracker can have multiple authorized members. Archived trackers leave active lists and retain their history. Accounts outside the tracker cannot read or change it. |
| `DBL-REQ-005` | Independent daily check-ins | Two members can independently mark the same calendar day on the same tracker. Each can change their own check-in. Retries leave one result per tracker, member, and day. Test that a change by one member leaves the other result intact. Test midnight and time-zone boundaries. |
| `DBL-REQ-006` | Separate heatmaps and progress | Each member has a separate keyboard-accessible heatmap, current streak, longest streak, and completed-day count. Use a text description as well as color. A check-in updates only the relevant member summary. |
| `DBL-REQ-007` | End-to-end API and web data behavior | A tracker list requests only the fields it uses and loads additional rows by cursor as the user scrolls. Dashboard sections use the bounded request queue. A fresh revisit uses cached data, and a stale revisit keeps existing values visible until the background refresh completes. |
| `DBL-REQ-008` | Audited runtime configuration | An authorized admin changes a reversible workspace setting, sees a new revision and audit event, verifies the effect in the running app, and restores it. A regular user cannot perform the change. Conflicting writes receive a clear conflict response. |
| `DBL-REQ-009` | Accessibility and responsive verification | Critical flows pass on the agreed Windows browsers and a compact touch viewport. Verify keyboard access, visible focus, readable heatmap states, accurate skeletons, and circular progress on pending buttons using the Dblue design system. |
| `DBL-REQ-010` | Staging handoff | After the owner connects Vercel, confirm staging frontends target the staging API and data, and run the approved sign-in, tracker, permission, and settings smoke checks on the assigned HTTPS URLs. |

## Approved v1 tracker behavior

Use one binary check-in per tracker member per calendar day. Show a rolling 12-month heatmap with a clear legend, and let users edit past dates while blocking future check-ins. Use a time zone captured when the tracker is created so travel does not shift historical dates. Count the current streak through yesterday while the current day is still open. Member onboarding, permission details, and visibility of other member heatmaps remain G2 design decisions.

Keep schedules, reminders, numeric habit targets, public profiles, third-party tools, and paid plans outside the first milestone.

## Gate and readiness status

- **G1 approved** by the repository owner on 2027-01-01 with shared trackers and separate check-ins and heatmaps per member. This supersedes the single-user [G1 draft](brainstorming/15-first-release-requirements-draft.md).
- **G2 approved.** The owner approved [G2-DRAFT-01](brainstorming/16-g2-architecture-proposal.md), including owner-managed membership and private member progress. See [ARCHITECTURE.md](ARCHITECTURE.md).
- **G3 approved.** The owner authorized autonomous implementation of [G3-DRAFT-01](brainstorming/17-g3-implementation-plan-draft.md). Track execution in [TASKS.md](TASKS.md).
- Local platform and tracker verification, including the owner's confirmation that both Google accounts work, is recorded in [TEST_REPORT.md](TEST_REPORT.md). Owner-connected Vercel staging and G5 sign-off remain open.

## Shadcn UI migration plan

**Revision `SHADCN-01` · 2027-01-02.** The repository owner approved `DBL-REQ-011` at G1, then approved the shared component architecture at G2 and this exact autonomous plan at G3 on 2027-01-02. Production deployment is outside the approved scope.

**`DBL-REQ-011` acceptance.** Every platform-owned UI control, surface, and feedback pattern in Web and Admin comes from the shared shadcn/ui catalogue or is composed from it. Semantic HTML provides structure. The Google provider renders its official sign-in control inside the shared UI. Existing Dblue theme tokens, responsive behavior, session and data flows, button pending indicators, and check-in heatmap keyboard behavior pass regression checks.

**Approved architecture (G2).** Keep official shadcn registry sources in `packages/ui` with matching Vite workspace CLI configuration. Map shadcn semantic roles to the existing Tailwind 4 tokens. Use the shared catalogue for controls, form fields, cards, navigation, feedback, and loading. Compose the tracker heatmap from shared buttons and a semantic calendar layout, preserving its keyboard behavior. The alternatives were app-local catalogues and wholesale replacement of the theme. The shared catalogue keeps the two apps consistent and retains the approved visual identity. API contracts, data storage, and deployment are outside scope.

| Phase and task | Dependency | Exit criteria |
| --- | --- | --- |
| Foundation · `DBL-T-008` | G2 and G3 | Install the shared registry components, align theme tokens, and pass Web and Admin build and type checks. |
| Screen migration · `DBL-T-009` | `DBL-T-008` | Replace bespoke controls, navigation, forms, feedback, loading and heatmap controls across both apps. Audit direct controls and verify the approved exceptions. |
| Verification · `DBL-T-010` | `DBL-T-009` | Run lint, typecheck, builds, unit and browser regression checks. Verify desktop and compact layouts, axe checks, keyboard access and pending/fresh/stale UI. Record actual evidence, then request G5 sign-off. |

**Approved execution (G3).** Autonomous through the three phases, verifying before advancing at G4. Keep edits locally reviewable and exclude production deployment. If a component swap regresses a flow, stop that phase and correct the migration before continuing. Revert only the related UI changes if needed.

## Authentication UI refresh

**Revision `AUTH-UI-01`.** The repository owner approved the requirements, architecture, and autonomous implementation at G1–G3 on 2027-01-02. Rebuild the Web and Admin auth screen from the new [living design system](brainstorming/08-design-system.md). Unify Admin setup and sign-in at `/sign-in`, with `/manage/setup` redirecting there for existing links. Web shares the layout and keeps the setup-required state when Admin onboarding is pending.

**Approved requirements (`DBL-REQ-012`).** Use a distinct Dblue layout based on the dark, focused authentication reference. Show Admin setup fields or normal Google sign-in according to the bootstrap response. Keep the Google provider control, authenticated redirects, current retry and validation behavior, and protected access. Email/password and additional providers are outside this revision.

**Approved architecture.** Build a shared, auth-scoped layout in `packages/ui` using the existing shadcn/ui components and Dblue typography. Keep route decisions and API calls in their current apps. Admin `/sign-in` selects setup or sign-in from the existing server response. Legacy links redirect within Admin. The Web route keeps setup administration in Admin. API, database, OAuth configuration, and authenticated screens are outside scope.

| Task | Dependency | Acceptance |
| --- | --- | --- |
| `DBL-T-012` · Shared auth layout | G1–G3 approval | Both apps build with one dark auth layout. Keyboard focus, contrast, and mobile layout are verified. |
| `DBL-T-013` · Unified auth routing and states | `DBL-T-012` | Admin setup and sign-in share `/sign-in`; legacy links resolve. Web sign-in, setup-required, error, loading, and retry states work. Existing access controls and auth endpoints pass regression checks. |
| `DBL-T-014` · Browser verification | `DBL-T-013` | Run build, lint, typecheck, desktop and mobile sign-in and setup tests, and accessibility checks. Record simulated and live checks separately and present G5 evidence. |

Execute autonomously, with G4 checks at each phase. Recover by reverting the shared auth layout and client routing changes together. Deployment and database migrations are outside scope.

The owner supplied a second authentication reference and requested a centered light design. The [living design system](brainstorming/08-design-system.md#authentication-reference) supersedes the dark layout for this visual refinement. The approved routes and identity flows still apply.

## Custom Google sign-in button

**Revision `CUSTOM-GOOGLE-01` (`DBL-REQ-013`).** G2 and G3 approved by the repository owner on 2027-01-02, alongside global adoption of the centered light-card button styling across all shared buttons in Web and Admin and retention of the official multicolor Google `G` mark. Use a Dblue-owned shadcn button on Web and Admin. The button starts Google's [OpenID Connect server flow](https://developers.google.com/identity/openid-connect/openid-connect). Use [Google's approved assets and branding](https://developers.google.com/identity/branding-guidelines) for the Dblue implementation.

**Approved architecture.** The new button redirects to Google for account selection via `POST /api/v1/auth/google/start` (and `POST /api/v1/setup/start` for first-admin setup). NestJS stores a short-lived, single-use PKCE S256 attempt in `platform.oauth_attempts` bound to a browser-only `HttpOnly` cookie and allowlisted origin, verifies `setupToken` before redirecting during setup (storing only its SHA-256 digest), and handles `GET /api/v1/auth/google/callback` using the existing `google-auth-library` with `GOOGLE_CLIENT_SECRET` kept in the API runtime. Verify state, browser binding, PKCE verifier, and the ID token's issuer, audience, expiry and nonce. Keep current account admission, Admin permissions, session cookies and first-admin race protection. Redirect back to relative app paths using fixed error codes only.

| Phase | Verification |
| --- | --- |
| Local callback and attempt handling | Tests cover rejected or replayed state, bad credentials, wrong hosts, expired attempts, and first-admin race protection. |
| Web and Admin integration | Desktop and mobile browser tests cover the custom button, cancellation, error recovery, setup and sign-in with a simulated provider. |
| Release readiness | Apply migration `20270102100000_oauth_attempts.sql`, register both callback URLs, and supply `GOOGLE_CLIENT_SECRET` privately. Production release and credential updates require separate authorization. |

Production deployment and credential updates remain outside this approval.

## Tracker card sharing

**Requirement `DBL-REQ-014`.** The repository owner requested that All show the owner's heatmap card for other tracker members, that each member can select month visibility, and that new day and month choices start as Shared with Private selected manually. The owner authorized pushing the fix to `main` and merging to `master`.

**Architecture `TRACKER-VISIBILITY-01`.** The owner approved G2 on 2027-01-02. See [sharing boundaries](ARCHITECTURE.md#tracker-sharing).

**Execution plan `TRACKER-VISIBILITY-01-r1`.** The owner approved G3 and autonomous execution on 2027-01-02. The owner also requested desktop secondary navigation resizing before release.

| Task | Deliverable and acceptance |
| --- | --- |
| DBL-T-017 | Add the month setting migration and server visibility rules. Active members can discover the owner through All. Private months and days withhold data at API boundaries. A migration fixture verifies historical protection and fresh defaults. Regenerate contracts. |
| DBL-T-018 | Add Shared and Private controls using the existing visibility and confirmation pattern. Verify the owner appears in a member's All view, month changes persist, private cards disappear, and the owner retains access. Add the desktop divider and verify drag and keyboard resizing. Update the design system. |
| DBL-T-019 | Run local build, checks, API integration, and browser regressions. Verify the production migration, push to `main` and merge to `master` after release checks. Retain the migration on recovery and preserve month enforcement in the API. |

## Notifications, Inbox, and Chat

**DBL-REQ-015.** The owner approved G1 and G2 for the notification module, unified Inbox, and tracker-scoped direct chat on 2027-01-02. Launch includes HTML-only Gmail mail, opt-in Firebase push, in-app activity, one configurable daily background trigger, and the three-type/two-item Inbox above Profile. Use active tracker membership and sharing policy to protect private activity.

**DBL-NIC-R1.** The owner approved G3 and autonomous local implementation on 2027-01-02. The [combined implementation runbook](brainstorming/21-notifications-inbox-chat-implementation-runbook.md) defines phases, dependencies, task IDs, and verification. Live external delivery and production release require their applicable authorization.
