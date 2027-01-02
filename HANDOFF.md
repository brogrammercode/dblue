# Handoff

- `CUSTOM-GOOGLE-01` (`DBL-REQ-013`) and the global reference button styling are approved and verified locally on the `main` working tree (`DBL-T-015` / `DBL-TC-009`). All shared buttons across Web and Admin now use the exact dark slate-to-obsidian gradient primary button (`44px`, `9px` corners) and `#FFFFFF` / `#E6E6E6` outline button (`40px`, `9px` corners). `GoogleButton` is a Dblue-owned outline button with the official multicolor Google `G` mark calling the server-side PKCE S256 OpenID Connect flow (`POST /api/v1/auth/google/start`, `POST /api/v1/setup/start`, `GET /api/v1/auth/google/callback`). Migration `20270102100000_oauth_attempts.sql` is applied to local `dblue`, local `dblue_test`, and production Neon. Before live Google sign-in works, set `GOOGLE_CLIENT_SECRET` in `.env.local` (and API runtime env in production) and register `http://localhost:5173/api/v1/auth/google/callback` and `http://localhost:5174/api/v1/auth/google/callback` (plus production equivalents) in Google Cloud Console.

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
