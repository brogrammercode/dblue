# Notification Module Architecture

**Proposal · NOTIFICATIONS-01**

Use Dblue’s in-app Inbox, Firebase Cloud Messaging (FCM) for browser push, and Gmail SMTP for HTML-only email. Consistency Tracker is the first tool to publish events. All adjustable application policy is managed in Admin → Settings. This document proposes the architecture and channel defaults for review.

## What the user sees

| When | In-app Inbox | Browser push | Gmail email |
| --- | --- | --- | --- |
| An owner adds you to a tracker | **Consistency Tracker** shows a new access item. Open it to go to the tracker. | Optional alert that Dblue has a tracker update. | Optional HTML access notice to your verified account address. |
| Your own tracker activity produces a milestone | The Inbox groups it with other tracker updates. | Only if you chose this category and enabled push. | Optional digest includes the milestone. |
| A teammate sends you a message | The **Chat** section updates the conversation’s unread state. | Optional generic alert opens the conversation after authorization. | Off in the chat launch proposal. |

The Inbox dock lives directly above the profile card. It shows up to three types and up to two rows per type. The full Inbox loads more on scroll. The [chat architecture](20-chat-module-architecture.md#one-inbox-in-the-secondary-navigation) defines the shared dock, row behavior, and both **View more** controls.

```text
Secondary navigation                 Browser / lock screen        Gmail
┌────────────────────────────┐        ┌─────────────────────┐     ┌────────────────────┐
│ Inbox                    1 │        │ Dblue               │     │ A tracker update   │
│ Consistency Tracker      ▾ │        │ You have a tracker  │     │                    │
│ └ Tracker access granted  │        │ update.             │     │ Open in Dblue   →  │
│   View more, if needed     │        └─────────────────────┘     └────────────────────┘
├────────────────────────────┤
│ Profile                    │         Each path opens the protected resource in Dblue.
└────────────────────────────┘
```

## System flow

```mermaid
flowchart LR
  Tracker["Consistency Tracker"] -->|"Committed event"| Outbox[("PostgreSQL outbox")]
  Chat["Chat"] -->|"Message event"| Outbox
  Trigger["One scheduled API trigger"] --> Schedule["Shared job runner"]
  Schedule -->|"Process eligible events"| Outbox
  Outbox --> Policy["NestJS recipient and delivery policy"]
  Policy -->|"Eligible recipient"| Inbox[("In-app Inbox")]
  Policy -->|"Push enabled"| FCM["Firebase Cloud Messaging"]
  Policy -->|"Email enabled"| SMTP["Gmail SMTP"]
  Inbox -->|"Authenticated API"| Web["Web Inbox"]
  FCM -->|"Service worker"| Web
  SMTP --> Email["Recipient mailbox"]
  Admin["Admin Settings"] --> Policy
```

Persist domain changes and their outbox events in the same PostgreSQL transaction. Keep tracker-specific rules in the tracker module and delivery rules in the notification module. Producers send typed event keys and resource IDs. The API derives recipients and approved routes. It controls access on Inbox reads, delivery, and deep-link opens.

```mermaid
sequenceDiagram
  participant O as Tracker owner
  participant A as NestJS API
  participant D as PostgreSQL
  participant W as Shared job runner
  participant M as Added member
  O->>A: Add an admitted member
  A->>D: Commit membership and outbox event together
  A-->>O: Membership saved
  Note over W: The configured daily trigger starts the runner
  W->>D: Claim event and check current access
  W->>D: Upsert one Inbox item for the member
  opt Member enabled an eligible external channel
    W-->>M: Send a generic push or approved HTML email
  end
  M->>A: Open tracker from Inbox
  A->>D: Check current membership
  A-->>M: Show tracker or access-unavailable state
```

## Consistency Tracker notification catalogue

**Launch** is the recommended initial scope. **Optional** means a configurable event or digest candidate. **Local** means immediate UI feedback such as a toast. It creates no persistent alert by default. **Future** depends on a product feature that still needs approval. The channels listed are eligible, subject to preferences, current access, and policy. In-app notices go to the affected account unless the row names a different recipient.

| Event or condition | Recipient and destination | Tier | Eligible channels |
| --- | --- | --- | --- |
| Tracker created or renamed | Actor sees confirmation. Affected active members can receive a grouped rename notice. | Local for create and own rename, optional for teammate rename | In-app |
| Tracker archived, restored, or scheduled for deletion if deletion ships | Inform affected members about availability. Open the tracker only while allowed. | Launch for archive and restore, future for deletion | In-app, optional push |
| Membership granted or restored | Added account opens the tracker. Distinguish first access from reactivation. | Launch | In-app, push, email |
| Membership removed or access expires | Affected account sees a generic access-change notice. Link to its tracker list. Expiry applies if timed membership ships. | Launch for removal, future for expiry | In-app, email |
| Member joins or leaves | Owner can receive a batched summary for changes they did not initiate. Leaving depends on self-removal. | Optional for membership changes, future for self-removal | In-app |
| Membership request, approval, decline, invitation, or invitation expiry | Requester, recipient, or owner as applicable. Dedupe against the final access-granted event. | Future | In-app, push, email |
| One-off or recurring task created, edited, deleted, or changed between repeating and one-off | Task owner sees confirmation. Keep routine edits out of the Inbox. | Local | In-app toast |
| Task checked, unchecked, skipped, or restored | Actor sees confirmation. Bulk completion and reset produce one result each. | Local | In-app toast |
| Legacy check-in added, undone, or corrected | Actor sees confirmation. Treat legacy check-ins and task-based progress consistently for reminders and milestones. | Local | In-app toast |
| Open tasks today, missed or overdue activity, or a first-day onboarding nudge | Self only. Recheck task status and archive state before sending. Combine reminders per tracker and local date. | Optional | In-app, push |
| Streak at risk, streak ended, or return after inactivity | Self only. Group overlapping reminder reasons. | Optional | In-app, push |
| Streak milestone, personal best, first completed day, perfect day, or weekly/monthly goal | Self only. Send once per threshold and suppress repeats after undo/redo. Group closely related achievements. | Optional | In-app, push, email digest |
| Weekly or monthly recap | Self only. Include a compact summary through authorized app content and use a generic email open link. | Optional | In-app, email digest |
| Day or month set to Shared or Private | Actor receives confirmation. Re-evaluate pending and stored notices that depended on sharing. | Local | In-app toast |
| New shared activity or shared recap | Active members who opted in. Group only independently authorized data. | Optional, off by default | In-app only |
| Tracker-related direct message | Recipient sees an unread conversation row in **Chat** and follows it into the floating panel. | Launch with Chat | In-app, push |
| Assignment to a teammate, task due date changed, comment, mention, reaction, or owner nudge | Targeted recipient only, with access checks, mute, and rate limits. | Future | In-app, push, optional email for assignment |
| Import, export, or asynchronous report completed or failed | Initiating account sees a status item. Download links go through the API and enforce expiry and access. | Future | In-app, optional email |
| Transport failures, quotas, orphaned jobs, or provider configuration failure | Admin sees operational status and counts. User-facing Inbox state remains usable. | Launch operations | Admin status |

## Data and delivery model

```mermaid
flowchart TD
  Event[("outbox_events<br/>event key + resource + version")] --> Recipient[("inbox_items<br/>recipient + source + read / dismissed")]
  Recipient --> Attempt[("deliveries<br/>channel + destination key + status")]
  Settings[("notification_preferences<br/>category + channel + mute + quiet hours")] --> Attempt
  Devices[("push_registrations<br/>account + installation + last seen")] --> Attempt
  Window[("schedule checkpoints<br/>due time + occurrence key")] --> Event
```

| Area | Proposed mechanism |
| --- | --- |
| Event and recipient uniqueness | One recipient item per event and account. Use stable occurrence keys for scheduled work and version keys for repeatable resource changes. Use a separate unique delivery key for each channel and destination. Chat groups by conversation using the authoritative unread state. |
| Worker | Run bounded claims with a short database transaction, a lease, and concurrent workers using `FOR UPDATE SKIP LOCKED`. Release locks before outbound calls. Recover expired leases. Record pending, accepted, retryable, terminal, or suppressed outcomes. Provider acceptance and user read state have separate meanings. |
| Retry and mail uncertainty | Retry transient failures with backoff, stage deadlines, and batch limits. If SMTP times out after the message might have been accepted, record an ambiguous outcome and hold automatic resend for review. Provider retries can produce duplicates, so use stable app event IDs and notification group tags. |
| Scheduling | The shared API trigger starts notification jobs at the daily time and time zone configured in Admin Settings. The runner prepares due reminders and digests, then delivers eligible email and push in bounded batches. External delivery waits for the next run. In-app state needed immediately, such as chat unread counts, can be written or derived within the normal request flow. Expire reminders that miss their useful window. [API runbook](10-api-implementation-runbook.md#one-scheduled-trigger-for-all-api-jobs) |
| In-app | API owns the rolling feed, unread state, and authorized routes. Refresh on focus and use cursor pagination in the full Inbox. Store fetched data in the application’s client state, retain warm data on revisit, and show matching skeletons on first load. |
| Gmail SMTP | Use Nodemailer on the NestJS Node runtime with TLS on port 465, a dedicated Gmail sender, and a supported app password with 2-Step Verification. Send a complete, checked-in HTML document through the `html` field only. Omit the `text` field and plaintext alternatives. Escape substitutions, use verified addresses and allowlisted Dblue links, keep low send caps, and prioritize access notices over digests. [Vercel SMTP](https://vercel.com/kb/guide/sending-emails-from-an-application-on-vercel) · [Google app passwords](https://support.google.com/accounts/answer/185833) · [Gmail limits](https://support.google.com/mail/answer/22839) |
| Firebase push | Use no-cost FCM with the Web SDK and service worker, and send from the API through the Firebase Admin SDK. Request permission after explicit opt-in. Bind each installation to the current account, refresh it on sign-in, detach it on sign-out or opt-out, and retire invalid registrations. Use foreground delivery to refresh the Inbox and background delivery for a single generic alert. [Firebase pricing](https://firebase.google.com/pricing) · [Web delivery](https://firebase.google.com/docs/cloud-messaging/web/receive-messages) · [Registration management](https://firebase.google.com/docs/cloud-messaging/manage-tokens) |
| Settings and secrets | Admin → Settings owns module flags, category policy, allowed channels, limits, TTLs, retention, and sender settings. Users choose optional categories, quiet hours, and mutes in their preferences. Provider credentials remain write-only through the existing server-side `platform.secrets` pattern. Keep delivery controls separate so a Gmail or FCM outage leaves the inbox usable. |

## Privacy, contracts, and verification

```text
Your notification preferences
                              In-app       Push         Email
Tracker access                  On       [ Enable ]   [ Enable ]
Task and streak reminders   [ Enable ]   [ Enable ]        —
Weekly / monthly recap      [ Enable ]        —       [ Enable ]
Chat                            On       [ Enable ]        —

Quiet hours  [ Start ] — [ End ]     Time zone  [ Your time zone ▾ ]
```

This sketch shows the proposed launch defaults. Optional switches start off. The first attempt to enable Push explains the browser permission request. Quiet hours apply to optional push and email deliveries. In-app items remain available to read.

- Propose `GET /inbox/summary`, `GET /inbox/items?type=&cursor=`, `PATCH /inbox/items/:id`, a bounded mark-all-read action, preferences reads and writes, and authenticated push registration and removal. Use account-scoped cursor tokens, explicit field projections, server-derived owner IDs, CSRF protection on writes, and `private, no-store` on personalized routes.
- Shared tracker notifications require an active membership and the applicable month and day visibility to be Shared. A privacy change or revocation suppresses pending deliveries and withdraws affected previews and unread counts. Previously delivered external messages may remain visible, so external bodies carry generic copy and authorized app links. Access removal notices use a generic account-level destination.
- Include tests for duplicate job claims, rollback before commit, provider failure, permanent errors, revoked access between enqueue and delivery, private months and days, opt-in and mute, time-zone changes, archived trackers, and foreground/background push. Confirm local and production provider connectivity independently. Observe queue age, pending volume, and result counts without logging content or credentials.
- Approve launch events, category defaults, retention periods, schedule windows, and provider rollout before implementation. The recommended default is core in-app notices enabled and optional external channels opt-in.
