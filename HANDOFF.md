# Handoff

- `DBL-NIC-R1` has G1–G3 approval for autonomous local implementation. The local flow now includes the Inbox dock, full feed, tracker access and archive notices, floating chat, preferences, the HTML Gmail and FCM adapters, and an authenticated shared trigger. Feature migrations through `20270102223700` applied locally and to the isolated test database. External channels remain off by default. Continue with approved Preview credentials, hosted scheduler provisioning and acknowledgement, and live smoke verification. Optional reminders, digests, per-category preferences and quiet-hour policy remain pending. Preserve unrelated working-tree changes. [Combined runbook](brainstorming/21-notifications-inbox-chat-implementation-runbook.md)

- `TRACKER-VISIBILITY-01-r1` shipped at `07391d3` on `master` through [PR #8](https://github.com/brogrammercode/dblue/pull/8). Migration `20270102160000` is recorded on local, test, and production Neon databases. The local development task was restored after Playwright. See [verification evidence](TEST_REPORT.md#dbl-tc-013--tracker-sharing-and-desktop-sidebar).

- The custom Google redirect flow was already implemented on the current branch. Keep the existing database-backed credential configuration described below. The logo and heatmap follow-up replaces the shared brand mark and browser icons, and uses explicit heatmap color classes in cells, progress, and legends.

- **Database-only configuration (2027-01-02):** Per owner policy, `DATABASE_URL` is the only required API env var. Provider credentials (`GOOGLE_CLIENT_SECRET`, `INITIAL_ADMIN_SETUP_TOKEN`) live in the dedicated write-only `platform.secrets` table (`GET /admin/secrets` returns metadata only; `PUT /admin/secrets/:key` stores values with revision checks and redacted `secret.update` audit rows). First-time setup accepts `clientSecret` and validates `setupToken` against `platform.secrets`, then atomically persists `GOOGLE_CLIENT_SECRET` and deletes `INITIAL_ADMIN_SETUP_TOKEN`. Migration `20270102120000_platform_secrets.sql` must be applied to production Neon (and `GOOGLE_CLIENT_SECRET` inserted into `platform.secrets`) before deploying this change. **Accepted tradeoff:** without a KMS or key env var, DB/backup readers can read `platform.secrets.value`.

- Persistent Windows local development is active for this checkout. `scripts/local-dev.ps1` manages the background task. Web is on 5173, Admin on 5174, and API on 3000. Verified stop/start, loopback listeners, health and bootstrap, and API watch recompilation. Stop the task before Playwright and restart it afterward. See [local development](README.md#persistent-development-on-windows).

- `AUTH-UI-01` is ready for G5 review on the `main` working tree. `DBL-T-012` through `DBL-T-014` are verified locally under `DBL-TC-008`. Admin `/manage/setup` redirects to `/sign-in`, and both apps use the shared auth layout. The [design system](brainstorming/08-design-system.md) starts with the auth reference. Live Google account selection and production deployment were outside the local verification scope.

- Production Google sign-in follow-up `DBL-T-011`: the owner reported a provider button click error in Web and Admin and authorized pushing and merging the fix. Both public frontends have the expected popup header. Verify the shared FedCM option, credential callback and Admin setup recovery locally before releasing; real Google account selection needs a registered client and a browser session.

## Shadcn migration

- `SHADCN-01` in [MASTER_PLAN.md](MASTER_PLAN.md) is approved at G1, G2, and G3 in autonomous mode. `DBL-T-008` through `DBL-T-010` are verified locally under `DBL-TC-006`. The owner authorized pushing the migration to `main` and merging it to production `master` on 2027-01-02. Check the Web and Admin Vercel deployments and same-origin health routes after merge. If the release breaks either frontend, recover by restoring its previous known-good Vercel deployment or reverting the release commit. No database migration is involved. Live Google verification remains outstanding.

## Platform release

- Active plan: G3-DRAFT-01, authorized autonomous mode. G1, G2 and G3 approved.
- Local tasks DBL-T-001 through DBL-T-005 are verified. The owner confirmed both Google accounts work. DBL-T-006 awaits hosted preview validation.
- Branch strategy approved by the owner: `main` for development and hosted previews, `master` for default and production releases. The original staging commit `3d3a708` is preserved in `main` history. Production merge and deployment remain separately authorized.
- Hosted handoff: connect the three Vercel projects, set `master` as their Production Branch, and provide the three `main` preview hostnames.
- Production Neon has foundation migration `20270101090000`. The API at `apidblue-one.vercel.app` returns 200 for health and bootstrap. The Web production rewrite is released. Admin's `/api/v1/me` returned Vercel `NOT_FOUND` at `admindblue.vercel.app`. The Admin production rewrite targets the same API and must be verified after release. First-admin setup is available once the Admin rewrite is live.
- After the owner connects the Vercel projects, link their actual hostnames to the stage-scoped rewrites, provision the isolated Neon target, and verify hosted routes, identity, and provider configuration. [README](README.md) and [test evidence](TEST_REPORT.md).
