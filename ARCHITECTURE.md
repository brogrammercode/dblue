# Architecture

## Approved decisions

| Decision | Approval |
| --- | --- |
| DBL-DEC-001 · Shared tracker ownership, member-private progress, per-member/day persistence, web/API/admin and environment boundaries | G2-DRAFT-01 approved by the repository owner after G1-APPROVED-01 |
| DBL-DEC-002 · Autonomous local and staging implementation sequence | G3-DRAFT-01 approved by the repository owner. Staging requires the owner’s manual Vercel connection. |
| DBL-DEC-003 · One shared shadcn/ui registry for Web and Admin, themed with Dblue Tailwind tokens | SHADCN-01 G2 approved by the repository owner on 2027-01-02. See [DBL-REQ-011](MASTER_PLAN.md#shadcn-ui-migration-plan). |
| DBL-DEC-004 · Shared auth layout and Admin setup at `/sign-in` | AUTH-UI-01 G2 approved by the repository owner. See [DBL-REQ-012](MASTER_PLAN.md#authentication-ui-refresh). |

See the [approved G2 decision](brainstorming/16-g2-architecture-proposal.md), [approved G3 scope](brainstorming/17-g3-implementation-plan-draft.md), and [Dblue design system](brainstorming/08-design-system.md). Runtime implementation evidence belongs in TEST_REPORT.md.
## Tracker sharing

Decision `TRACKER-VISIBILITY-01`, approved by the owner on 2027-01-02. A tracker-scoped display roster exposes member IDs, names, and avatars to active members. The owner-only roster retains emails for management. A membership-scoped month table stores explicit choices. Heatmap and day reads enforce month and day visibility before responding to other members. Existing implicitly private activity retains its privacy. New choices default to Shared. Storing a separate month preference preserves day choices across month toggles. Release requires the additive PostgreSQL migration first. Prefer a forward API fix during recovery. Before restoring an API that lacks month enforcement, suspend tracker access to protect saved Private months, and retain the migration and its data.

## Notifications, Inbox, and Chat

The owner approved [NOTIFICATIONS-01](brainstorming/19-notification-module-architecture.md) and [CHAT-INBOX-01](brainstorming/20-chat-module-architecture.md) at G2 on 2027-01-02. The shared NestJS API owns PostgreSQL delivery state, access checks, and jobs. One configurable scheduled trigger drives the job runner. Web owns the single Inbox and floating conversation panel, and Admin owns operational policy. See [DBL-REQ-015](MASTER_PLAN.md#notifications-inbox-and-chat).
