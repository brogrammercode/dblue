# Repository Guidelines

## Mandatory Execution Standard

The repository-root [RUNBOOK.md](RUNBOOK.md) is the canonical execution standard for every engineering task. Follow its applicable procedures, lifecycle stages, approval gates, verification rules, templates, and documentation responsibilities within the authorized scope. Begin with activation, document ownership, and work classification (§§0, 2–3), then apply the universal starting procedure (§4) and any scoped `AGENTS.md` instructions. Read only the sections and templates required for the selected path.

| Work | Required procedure |
| --- | --- |
| Exploration or brainstorming | Use the read-only or discovery path in §§3–5. Record proposals as proposals and advance to implementation only with the applicable authorization. |
| Minor, isolated change | Use §8 for baseline inspection, a focused change, targeted verification, diff review, and reporting. Escalate under §§3 and 6 if the work becomes substantial or risky. |
| Substantial or cross-cutting change | Complete the §5 lifecycle and gates G1–G5. Follow §§6–7 for execution mode, phase approval, and escalation. Use the relevant §15 templates and the readiness and completion criteria in §16. Honor recorded approvals within their scope. |
| Continuation | Use §10 to reconcile `HANDOFF.md`, relevant `TASKS.md` entries, approvals, and the actual branch, diff, and test evidence before resuming the first eligible task. |
| Audit, migration, deployment, or recovery | Use the applicable procedure in §§12–13. Obtain separate authorization for production deployment and other gated actions. |

Use §9 to tie verification to acceptance criteria and record actual outcomes. Distinguish baseline failures, new regressions, blocked checks, and checks that did not run. Use §15 templates in the canonical documents governed by §2. Check for an existing equivalent before creating a missing record, and link related records by stable ID.

## Application Architecture and Design

- Use the [free-tier platform stack](brainstorming/04-final-tech-stack-free-tier.md) and [folder rules](brainstorming/05-folder-and-file-structure-rules.md) for the pnpm/Turborepo workspace, separate React web and admin apps, shared NestJS API, and raw PostgreSQL on Neon. Keep tool boundaries and data ownership intact.
- Follow the [API rulebook](brainstorming/06-api-rulebook.md) and [web rulebook](brainstorming/07-web-rulebook.md). The later Admin Settings policy takes precedence over earlier examples that put adjustable application values in environment variables. Preserve the existing API contracts, browser-state ownership, cache behavior, and loading patterns.
- Use the [Dblue design system](brainstorming/08-design-system.md) and shared UI primitives for new or changed screens. Reuse the applicable tokens, component variants, accessibility behavior, and layout patterns. Use the [setup](brainstorming/09-overall-setup-runbook.md), [API](brainstorming/10-api-implementation-runbook.md), [web](brainstorming/11-web-implementation-runbook.md), and [admin](brainstorming/12-admin-implementation-runbook.md) checklists as project-specific implementation references under the root execution standard.

## Contributor Conventions

- When introducing a module or toolchain, document source, tests, assets, generated output, prerequisites, tool versions, and the exact setup, development, build, and check commands in the root README.
- Match neighboring modules, framework conventions, and configured formatting and lint rules. Use descriptive names. Keep test fixtures close to the tests that use them.
- Cover new behavior and add regression coverage for bug fixes when a test runner exists and the change warrants it. Follow its test naming conventions and document how to run the suite and individual tests. Record adopted coverage thresholds.
- Use short, imperative commit subjects when committing is authorized. In pull requests, describe the change and verification, link related issues when available, and include screenshots for visible interface changes.
