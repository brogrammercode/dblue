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
| NIC-T01 | Baseline and ownership | DBL-NIC-R1 G3 | VERIFIED | Local baseline checked and approvals recorded. |
| NIC-T02 to T09 | Settings and scheduler foundation | NIC-T01 | IN_PROGRESS | Authenticated trigger and claims passed locally. Per-job controls, recovery and schedule changes need further checks. |
| NIC-T10 to T14 | Notification projection, preferences and delivery state | NIC-T02 to T09 | IN_PROGRESS | Inbox projection, read state and channel opt-in work locally. Category controls, quiet hours and retry edge cases remain. |
| NIC-T15 | Tracker access and archive events | NIC-T10 to T14 | IMPLEMENTED | Access events have integration evidence. Targeted archive and restore notification checks remain. |
| NIC-T16 | Optional reminders and milestones | NIC-T15 | PENDING | Optional follow-up. |
| NIC-T17 to T18 | Tracker notification privacy and verification | NIC-T15 | IN_PROGRESS | Revocation suppression passed with provider doubles. Additional privacy cases remain. |
| NIC-T19 to T24 | Gmail and Firebase delivery | NIC-T10 to T14 | IMPLEMENTED | HTML MIME and simulated delivery passed. Live verification awaits Preview authorization and provider setup. |
| NIC-T25 to T31 | Chat backend | NIC-T02 to T04 | IN_PROGRESS | Creation, sends, history, read cursors and access revocation passed locally. Retention and further edge cases remain. |
| NIC-T32 to T45 | Inbox and floating chat | NIC-T25 to T31 | IMPLEMENTED | Two-account flow passed on Chrome, Edge and compact Chrome. Detailed overflow, focus, reconnect and cross-tab checks remain. |
| NIC-T46 to T48 | Admin settings, credentials and job history | NIC-T02 to T09 | IN_PROGRESS | Local controls and job history work. Effective schedule and backlog controls remain. |
| NIC-T49 | Hosted scheduler adapter | NIC-T46 | BLOCKED | Awaiting approved Preview and Vercel scheduler access. |
| NIC-T50 | Admin and operator verification | NIC-T46 to T49 | IN_PROGRESS | Local Admin regressions passed. Hosted synchronization and recovery remain to verify. |
| NIC-T51, NIC-T53, NIC-T54 | Build, integration and browser checks | NIC-T04 and NIC-T45 | VERIFIED | Five unit, fourteen integration and fifteen browser cases passed across initial and retry runs. |
| NIC-T52 | Database migration verification | NIC-T03 | IN_PROGRESS | Migrations applied locally and in the isolated test database. Clean-install and targeted grant checks remain. |
| NIC-T55 | Performance and runtime budgets | NIC-T50 | PENDING | Measure polling, queries, connections and runner duration. |
| NIC-T56 | Preview schedule and live delivery | NIC-T49 | BLOCKED | Awaiting Preview and controlled-send authorization, provider setup and test recipients. |
| NIC-T57 | G5 evidence and sign-off | NIC-T51 to T56 | IN_PROGRESS | Local evidence recorded. Preview verification and sign-off remain. |
| NIC-T58 to T62 | Production release and follow-up | NIC-T57 | BLOCKED | Requires Preview verification and separate production authorization. |

The [approved implementation plan](brainstorming/17-g3-implementation-plan-draft.md) defines scope and phase gates. The tracker API and frontend were verified using the approved identity contract and synthetic sessions so their independent checks could advance while live provider access remained pending. [Test evidence](TEST_REPORT.md)
