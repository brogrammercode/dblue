# Pre-implementation questionnaire

Answer in this file or reply using the question IDs. You can write **Use all recommendations except…**, then list your changes and fill in the ownership details in Q19–Q23. Use **Unknown** for anything we should investigate. Please share account ownership and availability only. Credentials, tokens, and connection strings belong in the appropriate secure settings.

These answers will be used to prepare the requirements for **G1**, reconcile the architecture at **G2**, and present the exact implementation plan and execution mode at **G3**. Review happens against the resulting revisions. See the [root execution standard](../RUNBOOK.md) and [readiness note](13-implementation-readiness.md).

## A. First release and acceptance

| ID | Question | Recommended answer and reason |
| --- | --- | --- |
| Q01 | What is the first milestone? | **A working platform foundation on staging.** Include the web workspace, shared API, admin panel, Google sign-in, and one reversible admin setting that changes workspace behavior without a redeploy. This proves the three apps work together. |
| Q02 | What should we use as the first tool? | **A staging-only sample tool with synthetic records.** Use it to test direct routes, tabs, field selection, infinite scroll, and cached revisits. Pick the first real tool after the platform works. |
| Q03 | Who should use the first release? | **You and a small group of invited testers.** Keep public signup closed initially, use controlled Google accounts, and keep the intended use personal and non-commercial while relying on Vercel Hobby. Tell me if public or commercial launch is an immediate requirement. |
| Q04 | What is out of scope for that milestone? | **Real tool development, teams, payments, a marketplace, and desktop or mobile apps.** Keep the workspace responsive in the browser and protect the first milestone from unrelated work. |
| Q05 | Which integrations need to work on day one? | **Google sign-in is required.** Build Drive, Gmail SMTP, and FCM as later, independently gated phases after the core slice passes. Tell me if any one of them must be included in the first acceptance check. |
| Q06 | What specifically counts as a successful first release? | **A tester signs in, opens the sample tool from the launcher and a direct link, switches tabs, and revisits retained data. An admin changes a setting and verifies it takes effect without a redeploy, then restores it with an audit record.** Include a denied admin request and a cross-account isolation check. |
| Q07 | Which browsers and devices must pass? | **Current Chrome and Edge on Windows for the first full test pass. Add a compact touch viewport test, keyboard testing, and WCAG 2.2 AA as the accessibility target.** Flag any browser or physical device you need tested before release. |

## B. Identity, data, and operator controls

| ID | Question | Recommended answer and reason |
| --- | --- | --- |
| Q08 | How should people get accounts? | **Invite-only Google sign-in for staging.** A valid Google identity still needs explicit platform access. Use distinct test accounts for a regular tester, an admin, and a denied account. |
| Q09 | What roles should exist initially? | **Regular user and admin.** Define admin capabilities separately for settings edits, audit reads, and access changes. Defer teams and custom roles. |
| Q10 | Who should become the first admin, and who should approve high-impact changes? | **You as the first admin and approval owner.** Confirm whether a second trusted operator should have recovery access. Identify people by role or alias in your answers. Enter actual identity details through the restricted setup flow when needed. |
| Q11 | What should the admin manage in the first milestone? | **Setup, settings grouped by module, audit history, settings restore, and minimal readiness status.** Start with a reversible workspace setting to demonstrate the full change path. Defer richer account-management screens until a real workflow requires them. |
| Q12 | What is the configuration policy? | **Keep the existing rule.** Admin Settings owns adjustable application values. Server environment variables hold credentials and inputs needed to start or reach the settings store. Hosting and provider configuration stays at the provider layer. |
| Q13 | What data may staging contain, and what should happen on account removal? | **Use synthetic fixtures and consenting test accounts only.** Revoke sessions and remove access first. Define deletion and retention before introducing real user data or automatic deletion. |
| Q14 | Who should own files when Drive is enabled? | **The user, in their connected Google Drive account.** Dblue stores a file reference and metadata. Separate unlinking from deleting the file in Drive. |

## C. Architecture and delivery decisions

| ID | Question | Recommended answer and reason |
| --- | --- | --- |
| Q15 | Should the existing stack, rulebooks, and design system carry forward? | **Yes.** Keep the free-tier stack, one NestJS API, raw Neon PostgreSQL, React/Tailwind, TanStack Query and Zustand, Turborepo, and the Dblue design. List any specific exception you want reviewed at G2. |
| Q16 | Which branch should Vercel treat as production? | **Keep `master` and use `staging` for integration previews.** The repository is already on `master`. This avoids a branch rename and lets us align the deployment examples with the repository. |
| Q17 | How should environments and deployments be separated? | **Local, isolated hosted staging, then separately authorized production.** Use different database targets and credentials for staging and production. Route both staging frontends only to the staging API. |
| Q18 | When should Cloudflare and the custom domain be configured? | **After the staging flows work on Vercel URLs.** Then configure Cloudflare on a domain you control and repeat TLS, caching, Google origin, and private-route checks. Reuse a domain to stay within the zero-cost goal. |

## D. Ownership and prerequisites to fill in

| ID | What I need from you | Recommended answer if undecided |
| --- | --- | --- |
| Q19 | Who owns the GitHub repository and Vercel account? Is Vercel Hobby access already available? | **Use the existing personal repository and the account you control.** Reply with an account alias and `available`, `needs setup`, or `unknown`. |
| Q20 | Do you already control a domain managed in Cloudflare? Which hostnames do you want to use? | **Use `app.<domain>` and `admin.<domain>` on an existing domain.** Reply `no domain yet` if needed, and start on Vercel URLs. |
| Q21 | Which provider accounts already exist and are accessible to you? | **Use separate staging targets under accounts you control.** List `available`, `needs setup`, or `unknown` for Neon, Google Cloud OAuth and Drive, a Gmail sender account, and Firebase Spark. Tell me who owns them if that person is different from you. |
| Q22 | Where are the first testers located, and do you have any data location requirements? | **Choose available API and Neon regions close to one another and suitable for the first testers.** Reply with the primary country or time zone and any location requirement. We can verify exact provider region availability during setup. |
| Q23 | Who can manage releases, rotate credentials, and recover the database or admin account? | **You own release and recovery initially.** Confirm whether anyone else is authorized, and identify any approved backup storage location by type or alias. |

## E. Execution and release authorization

| ID | Question | Recommended answer and reason |
| --- | --- | --- |
| Q24 | After approving the exact plan, which execution mode would you prefer? | **Autonomous within the approved local and staging implementation plan.** Verify each phase and stop for material scope changes, production activity, or unresolved blockers. Choose **Controlled** if you want to approve every phase before the next begins. |
| Q25 | How should the work be delivered in Git? | **Use a dedicated implementation branch and reviewable commits or a draft pull request when authorized.** Keep merging and production deployment as separate decisions. Tell me if you want local changes only. |
| Q26 | What is the spending policy if a free-tier limit or plan restriction blocks us? | **Zero paid spend.** Surface the specific blocker and the impact on the approved scope. Continue independent work within the existing free-tier plan where possible. |
| Q27 | What release actions should stay behind a separate decision? | **Production deploys, production data changes, external sends to real users, and launching or migrating public domains.** Use local or staging test data and approved test recipients first. |

## Quick reply template

```text
Use all recommendations except:
Q__ — ...

Q19 — GitHub owner/alias; Vercel availability
Q20 — existing Cloudflare domain or no domain yet; preferred hostnames
Q21 — Neon / Google Cloud / Gmail / Firebase availability
Q22 — tester location; any data location requirement
Q23 — release and recovery owner; backup location type if known

Anything else that must be true before we start:
```
