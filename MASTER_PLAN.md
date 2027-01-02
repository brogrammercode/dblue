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
