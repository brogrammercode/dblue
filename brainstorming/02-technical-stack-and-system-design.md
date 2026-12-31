# Technology stack and system design

## My recommendation

Build a **web-first workspace in TypeScript**, with a Next.js frontend, one NestJS API, and PostgreSQL. Use a **modular monolith** for the API. Habit Tracker, Dictation, and future tools each own their routes, business rules, and data, while the API ships as one backend. Run transcription in a background worker using the same codebase. This gives each app a clear home and keeps the initial deployment manageable for one developer or a small team.

I'm assuming the initial tools are built by you, people sign in to use them, and the first dictation version records inside the browser. If dictation must type into other Windows applications from day one, add a small desktop companion to the first release and have it use the same API.

## Recommended stack

| Layer | Choice | How I'd use it |
| --- | --- | --- |
| Web workspace | Next.js, React, TypeScript | Shared launcher, sidebar, and tabs. Give apps direct URLs such as `/apps/habits` and load heavier app code when needed. [Next.js lazy loading](https://nextjs.org/docs/app/guides/lazy-loading) |
| API | NestJS, REST, OpenAPI | One public API under `/api/v1`, with feature modules such as `/api/v1/habits` and `/api/v1/dictation`. Generate a typed client for the web and future desktop app from the API contract. [NestJS modules](https://docs.nestjs.com/v6/modules) |
| Data | Managed PostgreSQL, Drizzle | Versioned SQL migrations and named schemas such as `platform`, `habits`, and `dictation`. [PostgreSQL schemas](https://www.postgresql.org/docs/current/ddl-schemas.html) · [Drizzle schemas](https://orm.drizzle.team/docs/schemas) |
| Accounts | Managed OpenID Connect provider | One sign-in across the workspace. Start with personal accounts and consistently scope records to their owner. Add team membership when a tool needs it. |
| Audio and processing | Private S3-compatible storage, pg-boss, hosted speech-to-text | Store recordings in object storage, keep job state and transcripts in Postgres, and process transcription in a worker. Pick a speech provider after testing your target languages, latency, cost, and data handling. [S3 upload URLs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html) · [pg-boss](https://github.com/timgit/pg-boss) |
| Development and tests | pnpm workspaces, GitHub Actions, Vitest, Playwright | One repository with independent app folders. Run type checks, API integration tests against PostgreSQL, and browser tests for critical flows in CI. Deploy the web, API, and worker on managed hosting. |

## High-level system design

```text
Browser workspace                     Windows companion (if needed)
Launcher / tabs / individual tools    Global shortcut / recording / text insertion
                 \                    /
                  Single API /api/v1
                  Platform | Habits | Dictation | Future tools
                    |          |         |
                    +----------+---------+------ PostgreSQL
                                         |       platform / habits / dictation / jobs
                                         |
                          Private audio storage   Background worker
                                  ^                 |           |
                                  +-----------------+           +--> Speech-to-text provider
```

- **Workspace.** The shell owns navigation, pinned apps, open tabs, and recent apps. A small registry supplies each built-in tool's ID, route, icon, and display name. Keep drafts and app-specific state with the tool. Decide what survives a tab switch and what also survives a reload.
- **App boundaries.** Keep `apps/web` for the shell and tool screens, `apps/api` for NestJS modules, and `apps/worker` for background jobs. Share API contracts and common UI components. Each module owns its tables and migrations. Cross-tool actions, such as sending a transcript to Notes, go through the receiving module's API or an explicit internal service. A common API gives you a place to define those links. You still decide which apps may exchange data and under what user permissions.
- **Data and authorization.** PostgreSQL schemas organize tables by app. The API must still authorize reads, writes, file access, and exports against the signed-in account. Keep schema ownership visible in code, enforce module boundaries with import rules, and test that one account cannot access another account's records. [PostgreSQL schema privileges](https://www.postgresql.org/docs/current/ddl-schemas.html)
- **Dictation flow.** The browser gets microphone permission in a secure context. The API creates an owner-scoped recording record and issues a short-lived upload URL for a unique object key. Once the upload is confirmed, queue a job keyed to that recording. The worker calls the speech provider and saves the result. The app polls for status initially, so processing can finish while the user is in another tool. Recover uploads that were confirmed but never queued, and make retries safe so a recording has a single saved transcript. [Browser microphone permissions](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) · [S3 upload URLs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html)

## What I would build first

1. **Shell and Habit Tracker.** Add sign-in, an app launcher, direct app links, and task switching. Ship a habit you can create and check off. Verify that data survives a reload and that another account cannot read it.
2. **Browser Dictation.** Record, upload, transcribe, edit, copy, and delete. Test denied microphone permission, interrupted uploads, job retries, and switching apps during transcription. Measure time from stopping a recording to seeing editable text.
3. **A third tool.** Use it to check whether adding an app requires changing the shell or borrowing another tool's tables. Once you've seen what repeats across three apps, document the registration process and extract the common parts.
4. **Desktop and larger catalog capabilities as needed.** If global dictation is central, move the desktop test ahead of step one. Prototype a Windows shortcut and text insertion into the apps you care about. Electron keeps the companion in TypeScript and provides a global shortcut API. Text insertion into other apps needs its own platform-specific implementation and testing. For catalog growth, add permission-filtered search and pagination when the list needs it. [Electron global shortcuts](https://www.electronjs.org/docs/latest/api/global-shortcut)

## Main challenges

| Challenge | Design response |
| --- | --- |
| Finding a tool in a large catalog | Start with favorites, recents, and name search. Add metadata, categories, and server-side search as the catalog grows. Load the selected app on demand. |
| Running apps in parallel | Preserve drafts and route state when switching tabs. Keep background work in the worker. Define how closing an app affects an active recording or unsaved edit, and limit how many heavy views remain mounted. |
| Cross-tool dependencies | Give each app one owner for its data and business rules. Use explicit interfaces for cross-tool actions and test the permissions on both sides. |
| Sensitive recordings and transcripts | Keep storage private, decide how long to retain audio, and implement deletion across stored files, transcripts, and queued work. Review provider retention and keep transcript content out of diagnostic logs. |
| Transcription quality, latency, and cost | Evaluate real microphones, background noise, and target languages. Track time to result and cost per recorded minute. Apply duration limits and usage quotas before opening broad access. |
| Failed uploads and duplicate jobs | Use recording IDs to deduplicate processing, make status visible, and reconcile pending jobs and abandoned uploads. Test worker restarts and speech-provider outages. |
| Desktop reliability | Test shortcut conflicts, microphone permissions, text insertion across target apps, and update distribution on Windows first. Keep desktop access to OS features narrowly scoped. [Electron security guidance](https://www.electronjs.org/docs/latest/tutorial/security) |
| Shared API and database load | Track API latency by tool, database load, queue delay, and worker failures. Give expensive tools workload limits and scale workers independently. Split an API module into a service when measured load or release needs justify it, while keeping the public API stable. |
| Maintenance across many apps | Define a minimum bar for every release covering permissions, accessibility, migration checks, and user-facing error states. Use staged releases so a single app can be disabled if it causes problems. |
| A future third-party catalog | If others can publish executable tools, design isolation, permission scopes, review, and revocation first. The initial in-process module design assumes trusted code that you control. |

The first architecture decision that depends on your product vision is **where dictation should work**. Browser dictation fits the shared workspace directly. System-wide Windows dictation also needs an installed companion and a reliable way to insert text into your target apps. The rest of the workspace can follow the same design in either case.
