# Task ledger

| Task | Phase | Prerequisites | Status | Acceptance |
| --- | --- | --- | --- | --- |
| DBL-T-001 | Foundation | G3 approval | VERIFIED | DBL-TC-001 |
| DBL-T-002 | Identity and settings | DBL-T-001 | VERIFIED | DBL-TC-002 · the owner confirmed live Google sign-in with the initial admin and a second account. Automated authorization and settings checks passed. |
| DBL-T-003 | Tracker API | Local identity and session contract | VERIFIED | DBL-TC-003 |
| DBL-T-004 | Workspace | DBL-T-003 | VERIFIED | DBL-TC-004 · local browser coverage |
| DBL-T-005 | Cross-app verification | DBL-T-002 through DBL-T-004 | VERIFIED | DBL-TC-002 through DBL-TC-004 · local identity, tracker isolation, runtime settings, and browser checks passed. Hosted validation is DBL-T-006. |
| DBL-T-006 | Vercel staging | DBL-T-005 and owner connection | BLOCKED | DBL-TC-005 |
| DBL-T-007 | Web and admin consistency fix | Approved Tailwind design standard | VERIFIED | Tailwind builds and browser regression checks in TEST_REPORT.md |
| DBL-T-008 | Shared shadcn foundation | SHADCN-01 G2 and G3 | VERIFIED | Both app builds and type checks passed with the shared registry and theme. |
| DBL-T-009 | Web and Admin migration | DBL-T-008 | VERIFIED | Both apps compile. Source review traced feature controls to the shared catalogue and provider exception. |
| DBL-T-010 | UI regression verification | DBL-T-009 | VERIFIED | DBL-TC-006 records local static, unit, browser, and automated accessibility checks. |
| DBL-T-011 | Google sign-in button compatibility | DBL-T-010 | VERIFIED locally | DBL-TC-007 covers browser-mediated button configuration, credential callback, and setup recovery. |
| DBL-T-012 | Shared auth layout | AUTH-UI-01 G1–G3 | VERIFIED locally | Shared UI typecheck and both frontend builds passed. Responsive verification is covered by DBL-T-014. |
| DBL-T-013 | Unified auth routing | DBL-T-012 | VERIFIED locally | Desktop and compact browser checks verified the unified route and legacy link. |
| DBL-T-014 | Auth regression verification | DBL-T-013 | VERIFIED locally | DBL-TC-008 records 12 passing browser cases, accessibility checks, and static verification. |
| DBL-T-015 | Global button styling and server-side Google OIDC | CUSTOM-GOOGLE-01 G2–G3 | VERIFIED locally | DBL-TC-009 records migration, contract generation, builds, typecheck, lint, unit (3/3), integration (6/6), Playwright (12/12 across Chrome, Edge, compact), and visual screenshot verification. Live Google login awaits `GOOGLE_CLIENT_SECRET` and callback URL registration. |
| DBL-T-016 | Database-only provider credentials (`platform.secrets`) | Owner policy 2027-01-02 | VERIFIED locally | DBL-TC-011 records migration `20270102120000`, write-only `GET /admin/secrets` & `PUT /admin/secrets/:key`, Admin UI panel, builds, contract generation, typecheck, lint, unit (3/3), integration (7/7), and Playwright (12/12 across Chrome, Edge, compact). |
| DBL-T-017 | Tracker visibility migration and API | TRACKER-VISIBILITY-01-r1 G3 | VERIFIED locally | Migration, member authorization, contract and privacy tests |
| DBL-T-018 | All cards, visibility controls and sidebar resizing | DBL-T-017 | VERIFIED locally | DBL-TC-013 browser and accessibility coverage |
| DBL-T-019 | Verify and release tracker visibility | DBL-T-018 | VERIFIED | DBL-TC-013 records the Neon migration, PR #8 and production smoke tests |

The [approved implementation plan](brainstorming/17-g3-implementation-plan-draft.md) defines scope and phase gates. The tracker API and frontend were verified using the approved identity contract and synthetic sessions so their independent checks could advance while live provider access remained pending. [Test evidence](TEST_REPORT.md)
