# Chat and Inbox Architecture

**Proposal · CHAT-INBOX-01**

Dblue Web has one **Inbox** dock card in the secondary navigation immediately above **Profile**. The first reference defines the dock’s nested hierarchy. The second defines the floating chat panel’s message cards. Use Dblue’s shadcn components, Tailwind tokens, and account avatars throughout.

## One Inbox in the secondary navigation

**Visual reference 1.** Give the Inbox one rounded outline and a compact header with its unread count and expand control. Each type has a status or category icon, title, optional latest activity time, and its own disclosure. Show its rows using indentation and a subtle branch line. Use unread markers and text labels that remain understandable without color. Keep text truncated in narrow sidebar widths and show the full title where it can be read or opened.

```text
SECONDARY NAVIGATION                 PRIMARY CANVAS
┌───────────────────────────┐        ┌────────────────────────────────────┐
│ Tracker A                 │        │ Tracker A                          │
│ Tracker B                 │        │ Your current workspace             │
│                           │        │                                    │
│ ┌ Inbox ───────────── 4 ▾┐│        │                                    │
│ │ ◉ Chat            2m ▾ ││        │                                    │
│ │ ├ Maya · 2 unread     ││        │                                    │
│ │ ├ Dev · 1 unread      ││        │                                    │
│ │ └ View more           ││        │                                    │
│ │ ○ Consistency    15m ▾ ││        │                                    │
│ │ ├ Tracker access      ││        │                                    │
│ │ └ Weekly recap        ││        │                                    │
│ │ ○ Platform        1h ▸ ││        │                                    │
│ │ View more              ││        │                                    │
│ └────────────────────────┘│        │                                    │
│ ┌ Profile ──────────────┐ │        │                                    │
│ │ Avatar · Your account │ │        │                                    │
│ └───────────────────────┘ │        └────────────────────────────────────┘
└───────────────────────────┘
```

| Element | Behavior |
| --- | --- |
| One dock | Mount in the authenticated Web workspace shell footer before the existing profile card. Use the same dock in the mobile navigation drawer. Keep it within the sidebar’s scrollable space when expanded. |
| Up to three types | Start with **Chat**, **Consistency Tracker**, and **Platform**. Render only types with content. Keep Chat first when it has activity. Rank the remaining types by configured priority, then recent activity. |
| Up to two points per type | A point is one actionable row. A Chat row represents one conversation. Each other row represents one notification or digest. Order unread rows first, then newest activity, with a stable tie-breaker. |
| **View more** inside a type | Display when that type contains more than two eligible rows. Open the full Inbox filtered to that type. Keep the dock cap at two. |
| **View more** at the bottom | Display when more than three eligible types exist. Open the full Inbox on **All types**. The wireframe shows both overflow controls. The **Inbox** title can open the full view even when nothing overflows. |
| Counts | Count unread conversations once each in Chat and unread Inbox items once each for other types. The top badge is the combined total across all accessible rows, including those outside the preview. |
| Choose a row | Chat opens a floating panel without changing the current workspace. Tracker and Platform rows follow the API-provided app route after authorization and mark the item read after a successful open. Opening the dock itself leaves read state alone. |

### Inbox and chat navigation

```text
View more under Chat                   View more below the types
┌─ Inbox ─────────────────────┐        ┌─ Inbox ─────────────────────┐
│ All types   [ Chat ▾ ]      │        │ [ All types ▾ ]             │
│ ● Maya   2 unread       2m  │        │ ● Chat · Maya           2m  │
│ ● Dev    1 unread       4m  │        │ ● Chat · Dev            4m  │
│   Nia                  35m  │        │ ● Tracker access       15m  │
│   Arun                  1h  │        │   Platform update       1h  │
│                            │        │   More items on scroll     │
└────────────────────────────┘        └─────────────────────────────┘
```

```mermaid
flowchart TD
  Dock["One Inbox above Profile"] --> Type["Expand a type<br/>Up to 3 types in dock"]
  Type --> Points["Show up to 2 points"]
  Type --> MoreRows["View more for this type"]
  Dock --> MoreTypes["View more across types"]
  MoreRows --> Filtered["Full Inbox · filtered"]
  MoreTypes --> All["Full Inbox · All types"]
  Points -->|"Chat conversation"| Float["Floating chat"]
  Points -->|"Tracker or platform item"| Resource["Authorized resource"]
  Filtered -->|"Chat conversation"| Float
  All -->|"Chat conversation"| Float
  Float <-->|"Expand / restore"| Expanded["Expanded chat"]
  Float -->|"Close"| Workspace["Return focus to opener"]
  Expanded -->|"Close"| Workspace
```

## Floating chat panel

**Visual reference 2.** Translate the illustrated composition into readable Dblue message cards. Use a soft gray panel surface, a vertical stack of white rounded cards, a round avatar on the left, and a heavier sender name above regular-weight message text. Use the same layout for incoming and outgoing messages, with **You** identifying the current account. Real avatars come from existing profiles, with a tinted initials fallback. The reference’s large typography scales to Dblue’s existing compact type system. Keep the chrome limited to conversation identity, expand or restore, close, the cards, and the composer. Wrap long messages and allow selection and copy.

```text
Floating desktop panel                        Expanded chat / mobile
┌─ Maya · Morning tracker ────── [⤢] [×] ┐     ┌─ Maya · Morning tracker ───── [↙] [×] ┐
│ ┌────────────────────────────────────┐ │     │            Older messages            │
│ │ (M)  Maya                          │ │     │ ┌───────────────────────────────────┐ │
│ │      Ready for today’s check-in?   │ │     │ │ (M)  Maya                         │ │
│ └────────────────────────────────────┘ │     │ │      Ready for today’s check-in?  │ │
│ ┌────────────────────────────────────┐ │     │ └───────────────────────────────────┘ │
│ │ (Y)  You                           │ │     │ ┌───────────────────────────────────┐ │
│ │      Yes, I’ll start after lunch.   │ │     │ │ (Y)  You                          │ │
│ └────────────────────────────────────┘ │     │ │      Yes, I’ll start after lunch.  │ │
│ ┌────────────────────────────────────┐ │     │ └───────────────────────────────────┘ │
│ │ (M)  Maya                          │ │     │ ┌───────────────────────────────────┐ │
│ │      See you then.                 │ │     │ │ (M)  Maya                         │ │
│ └────────────────────────────────────┘ │     │ │      See you then.                │ │
│ [ Write a message             ] [Send] │     │ └───────────────────────────────────┘ │
└────────────────────────────────────────┘     │ [ Write a message          ] [Send]  │
                                               └──────────────────────────────────────┘
```

Anchor one non-modal panel in the lower-right workspace on desktop. Keep the underlying workspace usable and coordinate the panel with toast placement. Expand into a larger accessible dialog with focus trapping and restore the compact panel in place. Use a full-height chat view on mobile with a close or back action. Preserve conversation, draft, and scroll position on expand or restore. Close returns focus to the launching row or a stable Inbox control. On opening, reveal unread messages or the latest card. Loading older messages preserves the scroll anchor. New messages avoid pulling readers away from older content and expose a keyboard-accessible jump action.

| State | Visible behavior |
| --- | --- |
| First load | Card-shaped skeletons keep the sender/avatar and message layout stable. |
| Cached revisit | Existing cards remain readable during a small background refresh indicator. If access is denied, remove the cached transcript immediately. |
| Empty conversation | Show the participant and composer. Keep the empty-state text short. |
| Sending | Keep a temporary card keyed by the client message ID. The Send button shows the shared circular progress indicator during submission. |
| Failed send | Preserve text and expose retry on the failed card. The same client message ID is reused. |
| Access revoked | Close or replace the conversation with an unavailable state, clear the affected draft and scoped cache, and refresh Inbox counts. |

## Proposed ownership, storage, and API

For the first release, recommend **plain-text 1:1 chat between active members of the same Consistency Tracker**. The same pair may have separate conversations in different trackers. Existing Google sign-in and the Dblue session identify users. Group chats, attachments, editing, deletion, and sharing externally require separate scope decisions.

```mermaid
erDiagram
  TRACKER ||--o{ CONVERSATION : scopes
  CONVERSATION ||--|{ PARTICIPANT : contains
  ACCOUNT ||--o{ PARTICIPANT : joins
  CONVERSATION ||--o{ MESSAGE : stores
  PARTICIPANT ||--o{ MESSAGE : sends
  PARTICIPANT ||--|| READ_CURSOR : tracks
  MESSAGE ||--o| OUTBOX_EVENT : emits
```

| Owner | Responsibility |
| --- | --- |
| NestJS Chat module | Own conversations, messages, participant read cursors, and sending policy. Validate text and resolve participant IDs from authenticated context. Recheck current tracker membership for both participants before reads and writes. |
| PostgreSQL | Use a `chat` schema. Give each conversation a unique tracker and normalized participant pair. Assign increasing message sequences under a short conversation lock and enforce unique client IDs per conversation and sender. Persist the message and outbox event atomically. Index message history by conversation and sequence. |
| Inbox projection | Combine the notification feed with the Chat unread projection in one summary call. Chat owns read state. Inbox reads that state and renders up to two conversation rows per type without adding a second unread record for each message. |
| Web | Keep panel mode, active conversation, and per-conversation drafts in Zustand under the signed-in account scope. Use the existing shared query/state and request queue for transcripts and Inbox data. Clear account-bound state on sign-out and affected state on revocation. |
| Admin | Configure rollout, rate limits, message size, polling intervals, notification defaults, and retention through Admin Settings. Operational views use aggregate counts and metadata. Transcript access requires an explicit, separately approved product policy. |

| Proposed endpoint | Purpose |
| --- | --- |
| `GET /inbox/summary` and `GET /inbox/items?type=&cursor=` | Load capped dock projections and the full scoped Inbox. Return only fields needed for preview, badges, and routing. |
| `POST /chat/conversations` | Create or return the authorized tracker-scoped 1:1 conversation from a participant selection. |
| `GET /chat/conversations/:id/messages?before=&after=` | Use one cursor direction per call. Fetch recent history by default, earlier history on upward scroll, and newer messages incrementally. |
| `POST /chat/conversations/:id/messages` | Create one plain-text message from validated body and client message ID. A repeated ID with identical content returns the canonical result. A mismatched reuse is rejected. |
| `PUT /chat/conversations/:id/read` | Advance the current participant’s read cursor to a visible server message, monotonically across devices. Recalculate unread state from actual unread incoming messages. |

## Message delivery and refresh

```mermaid
sequenceDiagram
  participant S as Sender Web
  participant A as Dblue API
  participant D as PostgreSQL
  participant R as Recipient Web
  S->>A: Send text and client message ID
  A->>D: Check memberships and commit message + event
  A-->>S: Canonical message and sequence
  R->>A: Fetch newer messages after saved cursor
  A-->>R: Authorized new cards
  R->>A: Advance read cursor after visible display
  A-->>R: Updated conversation and Inbox unread counts
```

Use incremental HTTPS polling for the open conversation on Vercel. Refresh the dock on focus and with a slower, bounded interval while the tab is visible. Pause while offline or backgrounded, back off on errors, and recheck authorization before rendering after a session change. FCM may prompt a fresh read or show a generic unread message alert while backgrounded. The [notification architecture](19-notification-module-architecture.md#data-and-delivery-model) owns channel delivery. Approve polling intervals after measuring free-tier request volume and message latency.

## Verification and open decisions

| Scenario | Expected evidence |
| --- | --- |
| 4+ categories or 3+ rows in a category | Dock shows at most 3 types and 2 rows per type. Each **View more** opens the correct filter and exposes remaining eligible rows on scroll. |
| Desktop narrow sidebar and mobile navigation | Single dock stays above Profile. Disclosure and row controls stay operable and accessible. A mobile row opens chat and dismisses navigation. |
| Open, expand, restore, close | Workspace stays in place. Draft and scroll position survive mode changes. Keyboard and focus handling pass. |
| Duplicate send, refresh, reconnect, and multiple tabs | One durable message, stable order, and a monotonic read cursor. Warm data refreshes without replacing the whole screen with skeletons. |
| Unrelated user, revoked membership, shared browser | Authorization checks reject direct-ID access. Stale previews, cached transcripts, drafts, and pending push are removed or suppressed. |
| One unread chat conversation with several messages | Shows one Chat point in the dock, a per-conversation unread count if needed, and no duplicate notification row. |

Confirm the first-release conversation scope, whether prior transcripts remain available after a participant leaves, retention periods, user mute controls, and any privacy rules for message previews. The recommended launch baseline removes conversation access when either member loses access to the tracker and uses generic external alerts.
