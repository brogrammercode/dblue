# G3 Implementation Plan Draft

| Field | Value |
| --- | --- |
| Revision | `G3-DRAFT-01` |
| State | Approved by the owner on 2027-01-01 for autonomous execution |
| Requirements | `G1-APPROVED-01` in [MASTER_PLAN.md](../MASTER_PLAN.md) |
| Architecture dependency | [G2-DRAFT-01](16-g2-architecture-proposal.md) |
| Requested mode | Autonomous after the owner authorizes the exact plan |
| Scope | Local implementation and verification, then invite-only Vercel staging after the owner connects the projects |

## Phase sequence and exit gates

| Phase | Dependencies | Work and evidence required for G4 |
| --- | --- | --- |
| `DBL-PH-01` · Foundation | G3 approval | Bootstrap pnpm/Turborepo and the three app shells. Add local Compose PostgreSQL and dbmate migrations. Document actual commands. Verify a clean install, app builds, repeatable migrations, and `/api/v1/health` locally from web and admin. |
| `DBL-PH-02` · Identity and settings | `DBL-PH-01` | Build bootstrap, sessions, origin checks, CSRF, first-admin setup, settings, audit, and restore. Build the restricted admin setup screen against the approved contract. Verify invite-only access, refusal of repeat setup, permissions, revision conflicts, and an audited setting restore. |
| `DBL-PH-03` · Tracker API | `DBL-PH-02` | Create schemas and the tracker module. Add membership, archive, independent check-ins, field projection, cursors, and heatmap summaries. Verify two accounts can check in on the same day, only the owner can manage membership, unauthorized access fails, and streaks and day boundaries are correct. Regenerate the shared OpenAPI client. |
| `DBL-PH-04` · Workspace and tool UI | `DBL-PH-03` | Build shared Dblue primitives, launcher, tabs, tool routes, tracker screens, heatmap, and accessible progress displays. Verify keyboard flows, infinite scroll, request scheduling, cached revisits, shape-matched skeletons, and pending buttons. |
| `DBL-PH-05` · Cross-app verification | `DBL-PH-02`–`DBL-PH-04` | Verify settings propagation from admin to the running web app, two-user tracker isolation, revocation, and failure recovery. Run targeted unit, SQL integration, browser, contract, accessibility, and build checks. Capture actual evidence against the requirement IDs. |
| `DBL-PH-06` · Staging handoff | `DBL-PH-05` and owner-connected Vercel projects | Use isolated Neon staging, Vercel-assigned HTTPS URLs, approved Google origins, and correct same-origin rewrites. Run the invited-user, admin, shared-tracker, and cache smoke checks. Record the deployments and outstanding limitations, then request G5 sign-off. |

Use the detailed [setup](09-overall-setup-runbook.md), [API](10-api-implementation-runbook.md), [web](11-web-implementation-runbook.md), and [admin](12-admin-implementation-runbook.md) runbooks to break these phases into executable tasks. Before requesting G3 approval, reconcile the task ledger against the accepted architecture and include each task's prerequisites, acceptance checks, and rollback or stop conditions.

## Requirement traceability and verification

| Check ID | Requirements | Verification |
| --- | --- | --- |
| `DBL-TC-001` | `DBL-REQ-001` | Clean local setup, migration replay, and health through both frontends. |
| `DBL-TC-002` | `DBL-REQ-002`, `DBL-REQ-008` | Test-account sign-in, rejected outsider, restricted setup, settings save and conflict, propagation, and audited restoration. |
| `DBL-TC-003` | `DBL-REQ-004`, `DBL-REQ-005`, `DBL-REQ-006` | Member isolation, same-day check-ins, revocation race, archive behavior, calendar and streak fixtures, and heatmap display. |
| `DBL-TC-004` | `DBL-REQ-003`, `DBL-REQ-007`, `DBL-REQ-009` | Chrome and Edge workspace flows, compact viewport, keyboard checks, list boundaries, queue behavior, and fresh and stale revisits. |
| `DBL-TC-005` | `DBL-REQ-010` | Smoke test both assigned frontend URLs against the isolated staging API and database. |

All checks are `NOT_RUN` in this draft. Record actual outcomes and environment in `TEST_REPORT.md`. Keep applied schema and deployed versions compatible. If staging access is unavailable, preserve local evidence and mark hosted checks blocked. Keep progress and exact next action in `PROGRESS.md` and `HANDOFF.md` once execution is active.

## Authorization and scope boundaries

- Autonomous execution applies only to the approved plan. Verify each eligible phase and stop at an unresolved authorization, security, data, or materially changed scope boundary.
- Production deployment, live external messaging, production data changes, and custom-domain activation require separate authorization. Drive, Gmail SMTP, Firebase Cloud Messaging, public signup, and new tools stay outside this release plan.
- The owner approved this revision and its autonomous execution mode. Record current execution in [TASKS.md](../TASKS.md) and keep G5 and production authorization separate.
