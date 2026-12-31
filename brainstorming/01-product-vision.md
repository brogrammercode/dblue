# An app workspace for a growing toolkit

## What I understood

You want one place to open and use a growing collection of tools. When you arrive, you see a launcher where you can search or pick an app. Every app feels complete on its own. Habit Tracker has its own calendar, check-ins, and settings. Dictation has its own recording controls, transcript history, and editing flow. You can keep both open and switch between them without losing your place.

The operating-system idea describes the experience well. The launcher is where you find things, the workspace is where you use them, and the platform handles the features they share. You can keep adding apps as ideas come up. The examples are starting points for shaping the platform, and the catalog can evolve as you build.

## How I picture it

```text
┌───────────────────────────────────────────────────────────────┐
│ Search apps                                      My workspace │
├──────────────┬────────────────────────────────────────────────┤
│ Home         │ Home   Habit Tracker   Dictation               │
│ All apps     ├────────────────────────────────────────────────┤
│              │ Habit Tracker                   Today         │
│ Pinned       │                                                │
│ Habit Tracker│ [x] Walk for 20 minutes                        │
│ Dictation    │ [ ] Read 10 pages                              │
│              │                                                │
└──────────────┴────────────────────────────────────────────────┘
```

- **Home** shows pinned and recently used apps, so you can get back to your regular tools quickly. A searchable, filterable **All apps** view handles discovery as the catalog grows.
- **Open apps** appear as tabs. The active app gets the main canvas and controls its own layout. Each app can have a direct link so you can open it from a bookmark and still reach the launcher.
- **Parallel work** starts with resumable tabs. You could switch to Habit Tracker while a recording is being transcribed, then return to the result. A split view could follow once there are workflows that benefit from seeing two apps together.

## How I interpret the shared API

I picture one API surface with shared sign-in and account services, plus separate groups of routes and tables for each app. For example, `/api/habits` would own habits and check-ins, while `/api/dictation` would own recordings and transcripts. Both can use the same account ID. Each app would own its UI, rules, permissions, and data model. That leaves room to develop each one independently without deciding today how many code repositories or services to run.

Cross-app features would be explicit. For example, Dictation could hand selected text to a future Notes app when you choose **Send to Notes**. That gives you a useful connection while keeping each app responsible for its own data.

## My take on where to start

The strongest reason to put these tools together is how quickly you can get to the one you need and pick up where you left off. I'd start with a searchable launcher, open app tabs, and two usable apps. Habit Tracker tests a recurring workflow with saved state. Dictation tests a different workflow involving recording, processing, and editing. If adding a third app feels straightforward and the first two still feel like complete products, the platform is heading in the right direction.

One choice worth keeping open is where dictation should work. I pictured recording and editing inside the workspace first. If you want a shortcut that types into other applications on your computer, that points to a desktop companion and is worth treating as its own product decision.
