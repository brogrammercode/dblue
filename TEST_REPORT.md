# Test report

Environment: Windows, Node 24.22.1, pnpm 11.22.0, Docker PostgreSQL 17; `master` at baseline `3e19d81` with uncommitted implementation changes. Tests use synthetic records and an isolated `dblue_test` database.

| Check | Status | Observed evidence |
| --- | --- | --- |
| DBL-TC-001 · Workspace and database | PASSED | Frozen pnpm install and `pnpm exec turbo run build lint typecheck test:unit --continue=always` succeeded. dbmate applied the initial schema on development and test databases. Re-running development migration was a no-op. A test dump restored successfully and reported revision `20270101090000`. |
| DBL-TC-002 · Identity, policy, and admin | PASSED locally | `pnpm test:integration` passed local authorization, CSRF, bootstrap replay, revision, and audit checks. Playwright used synthetic sessions. The owner separately confirmed live Google sign-in with the initial admin and the second account. |
| DBL-TC-003 · Tracker API | PASSED | Six PostgreSQL integration tests passed, including per-member and same-day independence, revocation races, ownership, cursor projections, retries and archived behavior, first-admin behavior with the Google dependency stubbed, and a current streak longer than the visible year. Calendar unit tests covered leap days and time zones. |
| DBL-TC-004 · Browser and UX | PASSED locally | `pnpm test:e2e` passed nine real-browser tests across Chrome, Edge, and a 390px touch viewport. Verified cache reuse and refresh, keyboard heatmap selection, separate heatmaps, admin denial and audit restore. Automated axe checks on the tracker and Settings passed. Full manual assistive-technology coverage was not run. |
| DBL-TC-005 · Hosted staging | BLOCKED | Owner-side Vercel connection, hosted Neon credentials, actual rewrites, and Google origin registration are pending. |

Generated OpenAPI and TypeScript files matched byte for byte after regeneration. The running development API and both frontend `/api/v1/health` routes responded successfully. Admin bootstrap reported setup available with no Google client configured. `pnpm audit --prod` reported no known vulnerabilities at the time of the check. No production deployment or external send was attempted.

**DBL-T-007 — Tailwind styling:** `pnpm exec turbo run build lint typecheck --continue=always` passed all 11 tasks. `pnpm test:e2e` passed all nine Chrome, Edge, and compact viewport cases, including the computed Tailwind button color and the existing axe checks. The shared Tailwind theme is the only authored stylesheet under `apps` and `packages`.

**DBL-T-002 — First-admin setup validation:** Admin lint, typecheck, and build passed. A synthetic request through `http://localhost:5174/api/v1/setup/complete` verified HTTP 400 with the `setupToken` field error for short input and HTTP 403 for a correctly shaped wrong secret. The supplied public client ID and local origins passed input validation. The live sign-in retry remains unverified.

**DBL-TC-002 — Live Google follow-up:** The owner reported that first-admin setup and the second account worked. A live GET to `/api/v1/bootstrap` through the admin origin confirmed setup closed and a Google client configured. The consumed local setup token was removed and the API restarted. Health checks on the API and both frontend origins passed after restart, and the web health endpoint responded again after the second account report.

**DBL-TC-005 — Vercel install triage:** The owner-provided build log for `master` at `7290c45` failed during `npm install` with `EUNSUPPORTEDPROTOCOL` on `workspace:*`. From `apps/api`, the `installCommand` in `apps/api/vercel.json` ran successfully with pnpm 11.22.0 and compiled `@dblue/constants`. A subsequent `pnpm build` exited successfully. Hosted packaging and health verification remain `NOT_RUN` for this fix.

**DBL-TC-005 — Vercel entry point:** The owner's retry on `7290c45` installed and compiled successfully before Vercel rejected `src/main.ts`. The import check from published `@vercel/nestjs@39.0.0` rejected that revision and accepted `8c0d92f`. On Windows with Node 24.22.1, the pinned install command, `pnpm exec turbo run build --filter=@dblue/api --force`, API typecheck and lint, and all six `pnpm test:integration` tests passed. The compiled API returned HTTP 200 at `/api/v1/health` with the expected JSON, `Cache-Control`, and `X-Request-Id`. Hosted verification of `8c0d92f` remains pending.

**DBL-TC-005 — TypeScript compatibility:** Vercel reported TS2550 on `master` at `29f278e`. TypeScript 5.9.3 reproduced TS2550 in the tracker and settings modules with `pnpm --filter @dblue/api exec tsc --noEmit --lib ES2020`. After the fix, that check, the forced Turbo API build, API lint, and all six PostgreSQL integration tests passed. The tracker integration test verified that an inherited `constructor` key is rejected with HTTP 400.

**DBL-TC-005 — Web routing:** On the live Web deployment, `/api/v1/me` and `/favicon.ico` returned Vercel `NOT_FOUND`. The API hostname previously reported by Vercel returned `DEPLOYMENT_NOT_FOUND` for `/api/v1/health`. The generated deployment hostname supplied by the owner redirects both `/api/v1/health` and `/api/v1/me` to Vercel Authentication. `pnpm -w exec turbo run build --filter=@dblue/web` passed with the favicon, and the copy in `dist` matched the source hash. Hosted API routing remains blocked on verification of the stable API Production domain.

**DBL-TC-005 — Production API domain:** On `apidblue-one.vercel.app`, `/api/v1/health` returned 200, `/api/v1/me` returned 401 without a session, and `/api/v1/bootstrap` returned 500 (request `92d88361-8673-461c-9642-af7d81fbed40`). The Production Web rewrite targets this host. Hosted Web routing and bootstrap verification remain pending.

**DBL-TC-005 — Database diagnostics:** The reported production log contained the PostgreSQL error name without a code. The API now logs the PostgreSQL SQLSTATE for unhandled database errors. A query for a missing relation in the local test database verified `42P01` in the server log and the unchanged generic 500 response. API build, typecheck, lint, and all six integration tests passed after the build completed.

**DBL-TC-005 — Production schema:** The owner's direct Neon connection had neither app schema nor migration history. dbmate 2.28.0 applied `20270101090000` and verification confirmed the migration record, 13 default settings, the tracker table, and an open first-admin setup. The deployed API returned HTTP 200 for `/api/v1/health` and `/api/v1/bootstrap`, with `setupAvailable: true`. Hosted Web and Admin sign-in remain unverified.

**DBL-TC-005 — Admin routing:** The released Web `/api/v1/bootstrap` returned 200, while Admin `/api/v1/me` returned Vercel `NOT_FOUND`. The Admin rewrite matches only `admindblue.vercel.app` and preserves the `/api/` path when forwarding to the production API. The Admin build passed and included the favicon. Live Admin routing remains pending release.
