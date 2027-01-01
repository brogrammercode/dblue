# G2 Architecture Proposal

| Field | Value |
| --- | --- |
| Revision | `G2-DRAFT-01` |
| State | Approved by the owner on 2027-01-01 |
| Approved requirements | `G1-APPROVED-01` in [MASTER_PLAN.md](../MASTER_PLAN.md) |
| Execution standard | [RUNBOOK.md](../RUNBOOK.md), §5 Stage 03 |

## Recommended architecture

Keep the pnpm and Turborepo monorepo with React web and admin apps, one NestJS API, and raw PostgreSQL. Put Consistency Tracker in its own web feature, NestJS module, and PostgreSQL schema. Use Docker Compose for local PostgreSQL and run the apps through pnpm. For hosted staging, use Neon and the three Vercel projects on Vercel-assigned URLs. The owner connects Vercel manually. Use a separate database and credentials for staging. Defer Cloudflare until a custom domain is available.

## Membership and visibility

| Decision | Recommendation | Alternative and trade-off |
| --- | --- | --- |
| Joining a tracker | The owner adds or removes existing, admitted platform users. An addition grants access to that tracker only. Start with an exact account reference or matched email, with a generic failure response and no searchable global user directory. | Invite links or external email notices add token lifecycle, delivery, and consent work. Defer them. |
| Editing a tracker | The owner can rename, archive, and manage the roster. Active members can view shared tracker details and submit their own check-ins. Archive preserves history and makes the tracker read-only. | Shared editing creates more permission and conflict cases. Keep one owner in v1. |
| Viewing progress | Each member sees their own heatmap, streaks, and totals. The owner sees the roster and shared tracker details. Owners and other members need explicit future approval to view another person's progress. | Member-visible heatmaps can support accountability. They also disclose behavioral history and are a broader sharing model. |
| Revocation | A removed member immediately loses API access. Keep their historical records separated from other members' results. If the same account rejoins, restore access to its own history. | Deleting at removal makes recovery harder and creates an irreversible action. Handle deletion through a separate policy. |

## Storage and request flow

- Model `trackers`, `memberships`, and `check_ins` in the tool's schema. A tracker has one owner, an immutable IANA time zone, and an archive state. Retain membership records after revocation so historical check-ins remain attributable.
- Key each check-in by `(tracker_id, member_user_id, local_date)`, with a foreign key to its membership. Use a PostgreSQL `DATE` for the tracked day. Compute today's boundary using the tracker's time zone. This allows different users to check in on the same date while keeping each user's write idempotent.
- Resolve the active member from the session. Check current membership for protected reads and under the write transaction for check-ins. Serialize revocation against check-ins through the same membership record and verify the concurrent outcomes. A platform admin role alone grants access to settings and audit operations in its authorized scope. Personal tracker progress requires tracker access and the appropriate member authorization.
- Use typed `/api/v1` routes under the tracker module for list, detail, membership, the signed-in member's heatmap, and setting or clearing a check-in. The heatmap response is bounded to the approved time window and returns that member's dates and summary. Cursor lists use allowlisted field projections; unlisted fields stay out of returned items.
- React reads server records through the shared TanStack Query client and bounded scheduler. Cache keys include the account and tracker. Check-in writes invalidate only the affected member's data. Logout, account changes, and explicit access denial remove private cached results. Zustand owns workspace UI state.
- Use Admin Settings for policy, flags, and adjustable controls. Keep credentials server-side. Preserve the existing stage-specific same-origin rewrites, session and CSRF rules, private response cache headers, and Dblue design system.

## Risks, verification, and recovery

| Risk | Verification or recovery |
| --- | --- |
| Cross-member disclosure or writes | Test two active members, an outsider, a removed member, and an admin without tracker access. Exercise the same date for both members and prove one write leaves the other's progress unchanged. |
| Revocation race or stale browser view | Race removal against a check-in and inspect the committed result. Revalidate protected data and clear it when access is denied. The API remains the authorization boundary. |
| Incorrect date or streak at a day boundary | Use deterministic time-zone fixtures around midnight, DST transitions, leap dates, and gaps. Reject future check-ins and verify historical dates remain stable. |
| Schema or deployment transition | Use additive dbmate migrations, separate migration credentials, and an isolated restore drill. Leave the tracker behind its runtime flag until required checks pass. A compatible frontend or API rollback must preserve the deployed schema and records. |

The owner approved this revision, including private member progress and owner-managed membership for existing admitted users. The decision is recorded in [ARCHITECTURE.md](../ARCHITECTURE.md) and is the basis for the [G3 execution plan](17-g3-implementation-plan-draft.md).
