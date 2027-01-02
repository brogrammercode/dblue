# Progress

- `DBL-NIC-R1` now connects the Web Inbox and floating conversation to the authorized API and PostgreSQL. Mocked Gmail and Firebase runs exercise delivery deduplication and revoked membership suppression. Admin shows requested scheduling settings and recent job results. Hosted scheduling and live provider verification await staging.

- `DBL-NIC-R1` is approved for autonomous local implementation. Scheduled-job locking, tracker access events, and the feature-gated direct chat API have local PostgreSQL evidence. Publication of Inbox items and external provider delivery are upcoming phases.

- `TRACKER-VISIBILITY-01-r1` shipped via [PR #8](https://github.com/brogrammercode/dblue/pull/8). Owner cards, day and month sharing, and desktop secondary navigation resizing passed local verification and production smoke checks under `DBL-TC-013`.

- G1-APPROVED-01, G2-DRAFT-01 and G3-DRAFT-01 accepted by the owner. Autonomous execution started for the approved local and staging plan.
- Working branch at activation: `master`. Staging needs the owner's Vercel connection.
- Local workspace, Compose PostgreSQL, and dbmate foundation verified. Verified a synthetic database restore to revision `20270101090000`.
- Implemented the NestJS identity, settings, and tracker modules, the workspace and heatmap, and admin setup, settings, account admission, and audit flows. Chrome, Edge, and compact browser checks verified independent same-day check-ins, cache revisits, revocation, and settings restoration with synthetic accounts.
- G5 remains open. See [test evidence](TEST_REPORT.md).
- The owner completed local Google first-admin setup and confirmed the second account works. Admin bootstrap remains closed and the consumed local setup token was retired. Hosted staging remains pending.
- The owner authorized commit and push of the implementation on `staging` for manual Vercel connection.
- SHADCN-01 migrated Web and Admin to one Dblue-themed shadcn/ui catalogue. Local verification is recorded under `DBL-TC-006`. G5 review is pending.
- AUTH-UI-01 delivered a shared dark sign-in layout and unified Admin setup and sign-in at `/sign-in`. `DBL-TC-008` records local verification and responsive visual review. G5 review is pending.
