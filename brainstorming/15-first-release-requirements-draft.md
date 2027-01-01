# First release requirements for G1 review

> Historical draft. The approved multi-user requirements are in the [Master Plan](../MASTER_PLAN.md).

| Field | Value |
| --- | --- |
| Revision | `G1-DRAFT-01` |
| Status | Draft for owner approval |
| First tool | **Consistency Tracker** |
| Target | Build and test locally, then verify on invite-only Vercel staging once the owner connects Vercel |
| Execution preference | **Autonomous** within the exact scope and plan approved at G3 |

## Decisions captured from your answers

- Build the platform and a real Consistency Tracker in the first milestone. Use synthetic accounts and tracker records for verification.
- Use local Docker and Docker Compose for the development and test environment. The proposed setup runs PostgreSQL in a local container and starts the apps through the pnpm workspace. Vercel remains the hosted target, with Neon for hosted PostgreSQL.
- Keep `master` as the planned production branch and `staging` for integration previews. The owner will connect Vercel manually. Start with Vercel-provided URLs. Defer Cloudflare activation until a custom domain is available.
- Provider accounts are available per the owner's confirmation. Add provider credentials through secure settings only when each integration needs them. Google sign-in is required in the first milestone. Google Drive, Gmail SMTP, and Firebase Cloud Messaging remain later integration phases.
- Keep the zero-spend requirement, existing stack and design system, and Admin Settings as the source for adjustable application values. Production deployment, real-user sends, production data changes, and public-domain launch remain separate authorization decisions.

## Proposed requirements and acceptance criteria

| ID | Requirement | Acceptance criteria |
| --- | --- | --- |
| `DBL-REQ-001` | Reproducible local foundation | On an authorized development machine, start a local PostgreSQL environment with Docker Compose, apply raw SQL migrations, and run the web app, admin app, and NestJS API. Both frontends reach the intended API through their local origins. |
| `DBL-REQ-002` | Invite-only identity and access | An invited Google account can sign in to the workspace. An unauthorized account cannot access private data or admin operations. A verified first admin can complete restricted setup once. Sessions and cached private data are cleared on logout or account switch. |
| `DBL-REQ-003` | Workspace launcher and tabs | A signed-in user can launch the Consistency Tracker, open it through a direct URL, and switch between the launcher and tool without losing their intended place. Refreshing a supported route restores the right screen. |
| `DBL-REQ-004` | Create and maintain personal trackers | A user can create a named tracker, rename it, and archive it. Archived trackers leave active lists and retain their history. Another account cannot read or change the tracker. |
| `DBL-REQ-005` | Daily check-ins | A user can mark or unmark a day on their tracker. Retrying the same change results in one intended state. The tracker uses a defined local day, and its behavior is tested across midnight and time-zone boundaries. |
| `DBL-REQ-006` | Heatmap and progress | A keyboard user can explore the visible calendar and identify completed days from an accessible description. Color reinforces completion status. The heatmap updates after a check-in, and a text summary displays current streak, longest streak, and completed days within the selected period or as labeled. |
| `DBL-REQ-007` | End-to-end API and web data behavior | A tracker list requests only the fields it uses and loads additional rows by cursor as the user scrolls. Dashboard sections use the bounded request queue. A fresh revisit uses cached data, and a stale revisit keeps existing values visible until the background refresh completes. |
| `DBL-REQ-008` | Audited runtime configuration | An authorized admin changes a reversible workspace setting, sees a new revision and audit event, verifies the effect in the running app, and restores it. A regular user cannot perform the change. Conflicting writes receive a clear conflict response. |
| `DBL-REQ-009` | Accessibility and responsive verification | Critical flows pass on the agreed Windows browsers and a compact touch viewport. Verify keyboard access, visible focus, readable heatmap states, accurate skeletons, and circular progress on pending buttons using the Dblue design system. |
| `DBL-REQ-010` | Staging handoff | After the owner connects Vercel, confirm staging frontends target the staging API and data, and run the approved sign-in, tracker, permission, and settings smoke checks on the assigned HTTPS URLs. |

## Proposed v1 tracker details for review

Use one binary check-in per tracker per calendar day. Show a rolling 12-month heatmap with a clear legend, and let users edit past dates while blocking future check-ins. Use a time zone captured when the tracker is created so travel does not shift historical dates. Count the current streak through yesterday while the current day is still open. These are draft product choices included in this revision for review.

Keep schedules, reminders, shared trackers, numeric habit targets, public profiles, third-party tools, and paid plans outside the first milestone.

## Readiness and next approval

- **G1** — Approve this exact requirements revision or request changes, including the proposed tracker rules. Record accepted requirements in `MASTER_PLAN.md` once approved.
- **G2** — Reconcile and approve the exact architecture for the tracker, local Docker workflow, and hosted Vercel and Neon environments.
- **G3** — Approve the dependency-ordered implementation plan, its scope, and the requested autonomous mode. Application implementation can begin once the first eligible task meets its prerequisites.
- **Local tooling check** — Docker CLI and Compose responded, but the Docker Desktop Linux engine could not be reached during verification. Resolve it before local database and integration testing. Vercel and provider access were not tested during this documentation pass.
