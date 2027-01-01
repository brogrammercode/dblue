# RUNBOOK.md — Repository Execution Standard

| Field                       | Value                                                                                        |
| --------------------------- | -------------------------------------------------------------------------------------------- |
| Document ID                 | RB-STD-001                                                                                   |
| Version                     | 1.0.0                                                                                        |
| Type                        | Permanent repository execution standard and reusable runbook template                        |
| Owner                       | Repository owner / authorized maintainer                                                     |
| Applies to                  | All applications, packages, services and infrastructure in this repository                   |
| Default workflow            | Discovery → Requirements → Architecture → Planning → Implementation → Verification → Closure |
| Default agent configuration | Repository owner's chosen Codex model and reasoning effort                                   |
| Language                    | English; concise, actionable engineering instructions                                        |

## 0. Activation and mandatory usage

This file defines HOW work is planned, executed, verified and recovered. It is not a feature backlog, architecture specification or proof that work has been completed.

**Installation:** Place this file at the repository root. Merge the following instruction into the existing root `AGENTS.md` once. Preserve existing valid instructions and application-specific rules.

> For every engineering task, locate the repository-root RUNBOOK.md and follow its applicable execution rules. Read the activation, document ownership and task-classification sections first; consult the specific procedure and templates needed for the task rather than loading every section on every turn. For substantial new work, use its full lifecycle, templates and approval gates. For small tasks, use its lightweight procedure. For continuation, reconcile HANDOFF.md, TASKS.md and current repository state before proceeding. Use the canonical documents for requirements, architecture, design systems, status and test evidence. Do not create competing workflow standards or skip required verification.

Arbitrary Markdown files are not necessarily automatically loaded by coding agents. The entry in AGENTS.md is required for reliable discovery by Codex. In nested applications or separate worktrees, make sure the root instruction remains reachable and follow applicable scoped agent instructions. Do not assume the file alone enforces compliance.

### 0.1 Normative language

- **MUST / MUST NOT:** Mandatory, subject to higher-priority instructions and authorized scope.
- **SHOULD / SHOULD NOT:** Default practice; document a justified exception where material.
- **MAY:** Optional when relevant.
- **N/A:** Not applicable; give a reason for material exclusions.
- Never silently change approved requirements, skip a mandatory gate, fabricate evidence, or grant yourself additional authority.
- The repository owner can approve scope, architecture, execution policy and changes to this standard. Platform permissions, privacy and safety boundaries remain in force.

## 1. Purpose and scope

Use this standard for new features, application development, integrations, refactors, migrations, audits, defect remediation, infrastructure changes, deployments and operational recovery.

Objectives:

- Convert a vague goal into approved and testable requirements.
- Preserve the actual architecture, business rules, design systems and coding standards of every affected application.
- Break approved work into small, dependency-aware units.
- Make execution safe, repeatable, traceable and recoverable.
- Prove completion through evidence rather than statements.
- Allow a fresh agent session to resume without relying on an earlier conversation.
- Minimize unnecessary context usage and repeated repository scans.

No generic tool, framework, library, file layout, or design convention in an example is a mandate to replace an existing project's choices.

## 2. Canonical repository documents

| Document        | Canonical responsibility                                                                                       | Update trigger                                                       |
| --------------- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| AGENTS.md       | Permanent agent entry point, engineering rules and scoped instructions                                         | Permanent workflow or standards change                               |
| ARCHITECTURE.md | Actual architecture, approved technical decisions, per-application code standards and design system references | Approved design change or verified implementation correction         |
| MASTER_PLAN.md  | Approved requirements, scope, roadmap, milestones and execution plans                                          | Approval or authorized scope change                                  |
| RUNBOOK.md      | This permanent execution standard, procedures and templates                                                    | Explicitly approved standard revision                                |
| TASKS.md        | Task and subtask ledger, dependencies, ownership and current status                                            | Task planned, started, interrupted, blocked, verified or closed      |
| PROGRESS.md     | Meaningful milestones, decisions implemented, discoveries and blockers                                         | Meaningful checkpoint                                                |
| HANDOFF.md      | Active objective, stage, approvals, working state, exact next step                                             | Before risky work, at meaningful checkpoints and before session ends |
| TEST_REPORT.md  | Test cases, current execution evidence, failures, gaps and release verification                                | Verification attempt or evidence invalidation                        |

### 2.1 One source of truth

- The latest authorized user direction defines the objective; approved requirements define the expected behavior.
- Source code and configuration establish the current implementation, not necessarily the correct behavior.
- Canonical theme tokens, shared UI components, framework configuration and actual established patterns establish implemented design and code standards.
- Use stable IDs and references rather than copying the same requirement, status or test result between files.
- The execution plan belongs in the relevant feature section of MASTER_PLAN.md; actionable tasks belong in TASKS.md. Keep RUNBOOK.md reusable and free of temporary task status.
- For unusually large or operationally distinct procedures, use a dedicated runbook under an existing documentation directory only when approved. Link it from MASTER_PLAN.md or appropriate operational documentation. Do not create redundant root-level tracking files.
- Preserve existing valid specifications, READMEs, API references, operational procedures, legal files and functional tool configuration.
- When documents disagree, investigate relevant implementation and approval history. Record the discrepancy, do not silently rewrite requirements to match a bug.
- If a required canonical file is missing, first check for an existing equivalent and consolidate without losing information. Do not invent historical progress.

## 3. Work classification and entry paths

Classify the request before deciding the workflow. Use the smallest safe procedure that meets the objective.

| Work type                 | Examples                                                    | Required path                                                          |
| ------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------- |
| Information / exploration | Explain code, compare technologies                          | Read-only investigation; no implementation or unrelated file changes   |
| Brainstorming             | New feature idea, product discussion                        | Discovery and requirements only until approved                         |
| Minor change              | Copy correction, small isolated bug fix                     | Lightweight procedure in Section 8                                     |
| Substantial feature       | New module, multi-screen workflow, new integration          | Full lifecycle in Section 5                                            |
| Cross-cutting change      | Auth, database, architecture, shared package, design system | Full lifecycle with impact analysis and explicit approval              |
| Audit                     | Security, performance, dead code, APK or release review     | Evidence-based audit procedure in Section 12                           |
| Migration / deployment    | Database migration, data import, production release         | Full or approved operational procedure with recovery and release gates |
| Incident / recovery       | Service outage, broken deployment, interrupted agent        | Stabilize safely using Section 13; obey escalation and authorization   |
| Continuation              | Resume approved work                                        | Section 10; resume first eligible task                                 |

Escalate a small request to the full lifecycle if investigation exposes changes to security, sensitive data, storage, external contracts, multiple applications, production state or difficult-to-reverse behavior.

## 4. Universal starting procedure

Before changing repository content:

1. Establish the repository root, current branch/worktree, applicable AGENTS.md instructions and the user's actual goal.
2. Classify the work and identify whether the requested stage is exploratory, planning, implementation or verification.
3. Inspect relevant Git status and diffs. Preserve user and previous-agent changes.
4. For continuing work, read HANDOFF.md and relevant TASKS.md entries. Confirm the applicable plan version and authorization.
5. Read the relevant MASTER_PLAN.md requirements, ARCHITECTURE.md sections, existing code, configurations, tests and documented conventions.
6. Identify affected applications, modules, shared packages, consumers and external dependencies.
7. Determine whether a baseline check is needed. Record existing failures separately from new regressions.
8. Identify missing information and material decisions. Ask only questions that cannot be resolved from repository evidence.
9. Confirm scope, constraints, expected deliverables and verification criteria before editing.
10. Work within the approved scope. Do not use a new feature request as permission to fix unrelated findings.

For complex work, plan first in a non-mutating mode where available. Saving planning documentation is allowed when within the requested scope and the current mode permits it; otherwise present the draft and persist it once permitted.

## 5. Full feature development lifecycle

### Stage 01 — DISCOVERY / BRAINSTORMING

**Entry:** A new substantial feature, project objective or change request has been introduced.

- Inspect existing relevant workflows, architecture, reusable capabilities, constraints and actual user needs.
- Collaborate interactively with the owner. Consider alternatives, trade-offs, feasibility, risks and edge cases.
- Ask focused questions with a recommended answer and the reason when a meaningful decision is needed. Allow free-form preferences.
- Challenge assumptions constructively. Distinguish facts, proposals, assumptions and unknowns.
- Explore user roles, use cases, success conditions, permissions, failure behavior and affected systems.
- Retain concise working decisions and open questions in HANDOFF.md if authorized to write planning notes.
- MUST NOT implement application code, lock architecture or mark exploratory ideas as approved.

**Exit:** Enough information exists to draft a requirements specification. Unresolved material questions are visible.

### Stage 02 — REQUIREMENTS

- Consolidate agreed needs into a testable specification using Section 15.2.
- Assign stable requirement IDs. Document functional and non-functional requirements.
- Include scope exclusions, user journeys, business rules, data ownership, validation, access control, errors, dependencies, accessibility and success measures as applicable.
- Specify measurable acceptance criteria. Use Given/When/Then where helpful.
- Separate current behavior, requested behavior, suggested improvements and assumptions.
- Present requirements, open questions and trade-offs for owner review.

**Gate G1 — Requirements approval:** Obtain explicit approval of the requirements revision before choosing a final architecture. Record approver, date, revision and exclusions. Only approved requirements enter MASTER_PLAN.md as approved scope.

### Stage 03 — ARCHITECTURE

**Entry:** G1 passed, or equivalent requirements approval exists.

- Inspect actual project structure and relevant code paths. Reuse validated patterns and components.
- Propose affected application boundaries, module ownership, data model, API contracts, state management, security, data flow, error handling and integration strategy.
- Evaluate reasonable alternatives and explain material trade-offs.
- Document migration, compatibility, rollback, resource usage, observability, performance and testing implications.
- Identify exact existing design system references for each affected UI application; preserve separate application identities.
- Consider concurrency, idempotency and failure recovery for stateful or distributed workflows.
- Mark proposed diagrams and data models as proposed until implemented and verified.
- Do not introduce new technologies or dependencies without justification and applicable approval.

**Gate G2 — Architecture approval:** Present the recommended technical design, affected boundaries, risks and alternatives. Obtain explicit approval; record the decision in ARCHITECTURE.md and link requirements in MASTER_PLAN.md. No application implementation yet.

### Stage 04 — PLANNING

**Entry:** G1 and G2 passed.

- Build a dependency graph and define phases, milestones, tasks, subtasks and steps using Sections 14–15.
- Map every approved requirement to implementation and verification IDs.
- Define entry conditions, deliverables, acceptance criteria, failure handling and rollback for all meaningful work units.
- Identify parallel work only when dependencies and file ownership permit it.
- Include baseline checks, automated tests, integration, security, accessibility, performance, visual consistency, regressions, documentation and release readiness where relevant.
- Prioritize tasks and flag unknowns. Do not invent dates or promise unreliable estimates.
- Check that dependency IDs exist, dependencies are acyclic, and every approved requirement has coverage.
- Persist the plan in MASTER_PLAN.md; record the executable ledger in TASKS.md; record approval stage and next action in HANDOFF.md.

**Gate G3 — Plan approval:** The owner approves the exact plan revision, permitted execution mode and scope. Default to controlled phase-by-phase execution unless the owner authorizes autonomous execution of the approved plan.

### Stage 05 — IMPLEMENTATION

**Entry:** G3 passed, prerequisites satisfied, dependencies verified or approved for integration sequencing.

- Execute tasks using Section 7.
- Work in dependency order. Keep each patch coherent, minimal and aligned with the approved objective.
- Use existing coding rules, design tokens, reusable UI components, APIs and architecture.
- Test incrementally; record evidence and checkpoints after meaningful work units.
- Stop affected work when there is an unapproved material scope, architecture, security or data change.
- Continue unrelated approved independent work when safe; do not bypass blockers.
- Keep the task ledger current. Do not label implementation itself as verification.

**Gate G4 — Phase exit:** Verify the phase deliverables and acceptance criteria. Record results and blockers. In controlled mode, request owner approval before the next phase. In autonomous mode, advance only when required checks pass and no new authorization is needed.

### Stage 06 — VERIFICATION

- Audit the implementation against each approved requirement, architecture decision, task acceptance criterion and applicable code/design rule.
- Run relevant unit, integration, E2E, regression, security, compatibility, accessibility, performance and release checks using Section 9.
- Review changed code independently from the original implementation assumptions. Use another reviewer or a fresh review context when complexity warrants it and available authority allows.
- Repair confirmed in-scope defects, then rerun affected checks.
- Clearly label passed, failed, blocked and unexecuted tests. Record actual evidence in TEST_REPORT.md.
- Do not call static inspection a successful runtime test.
- Unresolved material issues require remediation or explicit owner disposition.

**Gate G5 — Feature sign-off:** Verify the definition of done. Present residual risk and limitations. Owner approval of an exception does not convert a failed or unexecuted test into a pass.

### Stage 07 — COMPLETED / CLOSURE

- Mark only evidence-backed tasks VERIFIED or legitimately closed with an approved disposition.
- Reconcile requirement traceability and test evidence.
- Update architecture and requirement documents only where approved changes or verified implementation corrections warrant it.
- Update PROGRESS.md and HANDOFF.md; preserve any remaining limitations and next action.
- Report the implemented scope, verification, changed files, unresolved issues and rollout state.
- Do not deploy automatically unless production deployment is separately authorized. Feature completion and production deployment are distinct milestones.

## 6. Execution control, scope and approvals

### 6.1 Execution modes

- **Read-only:** Investigation, brainstorming or audit only. No application modifications.
- **Planning:** Produce specifications and plans; no application implementation.
- **Controlled:** Execute the next approved phase, verify it, checkpoint and wait for phase approval.
- **Autonomous:** Execute the approved dependency-aware plan through its authorized boundary, verifying each phase. No routine confirmation is required within that boundary.
- **Emergency:** Minimize impact and follow the existing approved incident process. Do not infer emergency authorization for production or destructive changes.

The user may authorize a clearly defined task directly, allowing the lightweight path or a later lifecycle stage when necessary prior approvals and information are already established. Do not force repeated approval of decisions that are already recorded.

### 6.2 Mandatory escalation conditions

Pause affected work and obtain a decision when:

- Approved requirements or architecture need material changes.
- Risky, irreversible or destructive actions are needed.
- Production deployment, real payments, customer data alteration, external messaging or privileged production operations are proposed without explicit authorization.
- A migration can lose data or cannot be safely recovered.
- Credentials, permissions, third-party costs or licensing materially change.
- Existing uncommitted work conflicts with the task.
- A required acceptance criterion cannot be met, or a blocking security or correctness issue remains unresolved.

Explain the blocker, impact, available alternatives, recommendation and the precise decision needed. Do not stop for trivial choices resolvable from existing standards.

## 7. Task execution procedure

For each approved task:

1. Resolve its ID, requirement links, acceptance criteria, owner and prerequisites.
2. Confirm current status and dependency readiness. Investigate partially implemented work before restarting.
3. Inspect relevant source files and existing tests; classify expected modifications.
4. Mark task IN_PROGRESS in TASKS.md and identify the active task in HANDOFF.md.
5. Implement only the approved changes in a logical sequence. Preserve interfaces and invariants unless approved otherwise.
6. Run scoped checks while developing. Add regression tests for confirmed defects where practical.
7. Review the diff for unintended modifications, accidental secrets, duplicate code and obvious failure paths.
8. Mark IMPLEMENTED when code is ready but not yet verified.
9. Execute the required checks and compare actual outcomes to acceptance criteria.
10. Record commands, environment, exit codes, results, failures and evidence in TEST_REPORT.md.
11. Mark VERIFIED only after the required acceptance evidence is valid. Otherwise classify the issue accurately.
12. Update PROGRESS.md at a meaningful checkpoint; update HANDOFF.md with verified state, remaining work and exact next action.
13. Commit or otherwise checkpoint according to the repository's authorized Git workflow. Never assume that writing a document commits or pushes application changes.

A successful test suite is not proof of full requirement coverage. Check the actual assertions and behavior.

### 7.1 Engineering consistency

For every affected application:

- Follow actual architecture, framework conventions, module boundaries, file names, typing, imports, error handling, validation, logging and testing patterns.
- Check existing lint, format, type-check, build, dependency and CI configuration. Use the repository's package manager and lockfile.
- Reuse existing utilities, components, schemas, services and interfaces; avoid unnecessary duplication or abstraction.
- Do not change working unrelated code merely to enforce personal preferences.
- Preserve backward compatibility unless explicitly changed; coordinate shared package consumers.
- Do not copy an insecure pattern blindly. Identify the issue and propose a scoped correction.
- Review unused exports, files and dependencies where relevant; investigate dynamic usage before deletion. Do not blindly run automatic cleanup.
- Keep documentation and generated types synchronized through the existing project tooling where applicable.

### 7.2 Exact application-specific UI consistency

- Identify the target application and read its relevant design system specification and canonical source.
- Reuse exact existing color tokens, typography, spacing, breakpoints, radius, elevation, icons, component variants, motion, navigation and layout patterns.
- Inspect existing equivalent screens and components before creating new UI.
- Preserve accessible names, keyboard interactions, focus, contrast, responsive layouts, themes, loading/empty/error/success states and validation.
- Do not create arbitrary colors, inline styles, new fonts or new UI libraries when approved equivalents exist.
- Do not merge distinct app design systems or redesign screens as a side effect of feature work.
- If a necessary variant is missing, derive it from established patterns, document it and obtain approval for material design changes.
- For significant UI changes, capture and compare representative screen sizes, themes and interaction states. Use existing visual regression tooling when available; record limitations when runtime access is absent.

### 7.3 Security, privacy and data integrity

- Validate untrusted inputs at the appropriate trust boundary; enforce authentication and authorization server-side.
- Verify ownership, role permissions, tenant boundaries and least privilege where applicable.
- Use parameterized data access, approved secret management and secure transport.
- Never print or commit secrets, private user data, tokens or unsanitized production logs.
- Consider retries, duplicate requests, concurrency, transaction boundaries and idempotency.
- Do not run invasive tests outside authorized environments.
- Use test accounts, synthetic data and sandbox payments for testing. Avoid production side effects.
- Document data retention, migrations and integrity constraints where relevant.
- Do not claim vulnerability absence based solely on a scanner or absence of recognizable patterns.

## 8. Lightweight procedure for minor work

For a small, clearly scoped change that does not require material architecture or requirement decisions:

1. Read applicable instructions and the relevant code.
2. Identify the bug or requested change, constraints and expected outcome.
3. Check baseline state and preserve existing work.
4. Make the minimal correct change.
5. Run targeted verification and inspect the diff.
6. Record meaningful results and update affected canonical documentation if appropriate.
7. Report what changed, what was actually tested and remaining limitations.

No full phase/milestone tree is required for a trivial edit or informational request. Use a task ID for tracked fixes. Escalate if the change becomes substantial or risky.

## 9. Verification standard

### 9.1 Verification layers

| Layer              | Objective                                                  | Examples of evidence                                   |
| ------------------ | ---------------------------------------------------------- | ------------------------------------------------------ |
| Static checks      | Detect syntax, type, style and structural issues           | Lint/typecheck/format output                           |
| Build              | Confirm deployable compilation                             | Build output, artifact identifier                      |
| Unit               | Validate isolated business logic                           | Assertions, test results                               |
| Integration        | Validate boundaries and real interactions                  | Database/API/service test output                       |
| End-to-end         | Verify user journeys                                       | Test runner output, screenshots, traces                |
| Regression         | Prevent existing behavior breaking                         | Reproduction and regression tests                      |
| Security           | Validate relevant trust boundaries                         | Auth/access-control checks, authorized scanner results |
| UI/design          | Confirm visual and interaction consistency                 | Screenshots, visual diff, manual review                |
| Accessibility      | Verify inclusive interaction                               | Keyboard, focus, screen reader, contrast checks        |
| Compatibility      | Validate supported devices, browsers, SDKs and consumers   | Actual matrix results                                  |
| Performance        | Measure agreed latency, throughput, resource or UX targets | Workload, hardware, p50/p95/p99, profiles              |
| Release/operations | Validate deployability and observability                   | Staging smoke tests, health checks, rollback drill     |

Select applicable layers based on impact; document why important layers are omitted. Do not unnecessarily run every tool for a typo. Do not rely solely on mocks for critical integration claims.

### 9.2 Test design

- Map each approved requirement to at least one meaningful verification method.
- Cover positive cases, invalid inputs, boundaries, empty states, permissions, failure modes, retries, duplicate requests and concurrency where applicable.
- Test expected behavior and verify that prohibited side effects do not occur.
- Define performance thresholds and representative conditions before measurements; compare baseline and changed versions under equivalent conditions.
- Prefer reproducible automated checks; use manual checks where needed and record exact steps.
- Respect environment limits, external services and test isolation. Never invent a passing test when the tool, device, credentials or service is unavailable.
- Distinguish baseline failures from regressions introduced by the current change.
- Rerun affected tests after relevant changes; older evidence is historical until revalidated. A retry must not hide a flaky result.

### 9.3 Test status and evidence rules

| Status  | Meaning                                                  |
| ------- | -------------------------------------------------------- |
| PASSED  | Executed, observed result meets expected result          |
| FAILED  | Executed, observed result differs from expected result   |
| NOT_RUN | Not executed; no result                                  |
| BLOCKED | Cannot execute due to a specific unresolved prerequisite |
| N/A     | Inapplicable; recorded justification                     |

Use Section 15.6 for test records. Capture exact commands and exit status when applicable, environment, relevant source revision or dirty-tree state, sanitized logs, observed outcome and evidence path. Never claim coverage beyond the actually executed scope. Static APK analysis is not emulator testing; successful build is not a successful user workflow.

## 10. Persistent checkpoints and session recovery

### 10.1 Checkpoint triggers

Checkpoint before risky actions, after a meaningful task, after phase verification, after a decision or blocker, before context compaction or session switch, and during long-running phases when useful.

Maintain a compact HANDOFF.md section with:

- Active feature and runbook/plan ID and revision.
- Lifecycle stage, approval gates and authorized execution mode.
- Branch/worktree, relevant commit and dirty-worktree summary.
- Active and last verified task IDs.
- Partial changes, files and unfinished operations.
- Important decisions and unresolved questions.
- Latest test IDs and results; outstanding verification.
- Current blockers, dependencies and exact next action.
- Any risks and operations that must not be repeated without checking state.

Never rely exclusively on an end-of-session update. Agents can be interrupted without warning.

### 10.2 Resume procedure

1. Read applicable AGENTS.md and this standard.
2. Read relevant HANDOFF.md and TASKS.md entries; identify the approved plan and gate state.
3. Inspect Git status, diffs, branches/worktrees and relevant source files.
4. Reconcile documented status with actual repository state and verify existing evidence is still applicable.
5. Discover pending background operations and tool results where possible.
6. Inspect partial work before taking over. Do not assume interrupted work did not happen.
7. For externally mutating actions, query authorized state or request confirmation instead of blindly retrying.
8. Reopen stale or incorrectly verified tasks; preserve valid work, including unrelated user changes.
9. Resume the first eligible approved task or stop at the unresolved approval gate.
10. Record the recovery checkpoint and proceed without requiring the previous conversation.

## 11. Git, parallel work and resource efficiency

- Inspect status and relevant diffs before and after changes.
- Respect existing branch strategy and worktree ownership. Do not use destructive reset, clean, force-push, broad restore or deletion without explicit authorization.
- Do not overwrite or stash unrelated user changes without permission.
- Use meaningful commits when authorized; never imply a commit/push/deploy happened unless it did.
- Establish interfaces and shared schema contracts before parallel execution.
- Assign non-overlapping file ownership or isolate parallel work in Git worktrees when authorized. A worktree alone does not guarantee merge correctness.
- Prefer a small number of parallel workers where beneficial and permitted; no automatic delegation for trivial work.
- Coordinate task ledger edits through a single owner or a conflict-safe merge process. Review and integrate changes before claiming success.
- Read the relevant documentation sections rather than the entire repository repeatedly. Use scoped search, current source evidence and filtered logs.
- Avoid dependencies, MCP servers, scripts, hooks and configuration changes that do not materially improve the approved work.
- Keep durable instructions concise; store feature-specific detail in the approved plan and relevant task entries.
- Never circumvent usage limits, tool permissions or security checks to finish faster.

## 12. Audit and remediation procedure

For a requested audit:

1. Establish artifact/repository identity, scope, environment, permissions and available tools.
2. Define inspection and test coverage. Distinguish read-only analysis from runtime or active tests.
3. Execute authorized checks and retain reproducible evidence.
4. Classify observations as confirmed defect, confirmed configuration, potential risk, improvement or unverified behavior.
5. Assess severity using impact, likelihood, affected data/users and available mitigations.
6. Identify root cause only when supported by evidence.
7. Provide a prioritized remediation plan with acceptance criteria and retesting.
8. Do not modify audited application behavior during an audit-only task.
9. Obtain approval before creating or executing remediation work beyond the original request.
10. Track approved findings in TASKS.md and verification outcomes in TEST_REPORT.md.

Use the finding template in Section 15.7. Do not equate a potential security weakness with an actual exploited breach.

## 13. Failure handling, migrations, deployment and recovery

### 13.1 Standard failure procedure

- Detect and capture the error, impact and last known good state.
- Stop dependent work; preserve logs, state and evidence.
- Distinguish transient errors from deterministic failures and partial external side effects.
- Retry only when safe and bounded. For mutations, first verify whether the previous operation succeeded.
- Investigate root cause, propose a scoped correction and retest.
- Escalate if approval, new credentials, a scope adjustment, production access or irreversible action is needed.
- Record status, resolution and next action in the appropriate canonical documents.

### 13.2 Migration and rollback controls

For changes involving schema, persistent data, infrastructure or external contracts, define:

- Source and target versions; data integrity invariants; compatibility window.
- Preconditions, expected affected rows/resources, backup/snapshot and recovery method.
- Dry-run or staging verification where available.
- Exact approved commands, environment, access and expected results.
- Monitoring, stop conditions and owner.
- Rollback or safe forward-recovery strategy; dependencies and consequences.
- Verification after recovery, including integrity and service health.

Do not promise that a database migration can be reversed. A backup must be usable and restoration tested where necessary. Never use a destructive rollback against user data by default.

### 13.3 Deployment and operational gates

Production release requires its own explicit authorization and applicable release procedure.

- Confirm intended environment, artifact revision, release configuration and required secrets are present without exposing values.
- Review migrations, backward compatibility, health checks and observability.
- Confirm required tests, approval, recovery procedure and rollback triggers.
- Prefer staging and safe incremental rollout when supported by existing infrastructure.
- Record deployment identifier, health metrics, smoke tests and release decision.
- Stop rollout when approved thresholds are breached; use the approved recovery procedure or escalate.
- Record actual deployment and verification results, not planned results.

For incidents, prioritize safe stabilization and evidence preservation, follow established escalation paths and avoid unauthorized actions. Conduct a post-incident review when appropriate.

## 14. Structure, IDs, dependencies and statuses

### 14.1 Execution hierarchy

Runbook → Phase → Milestone → Task → Subtask → Step → Verification → Checkpoint.

- A phase groups a coherent implementation stage.
- A milestone is a measurable result; it may group several tasks within a phase.
- A task is an independently executable and verifiable unit.
- A subtask describes a smaller trackable unit where needed; omit unnecessary granularity.
- A step is a concrete action, often including an exact command or source path.
- Verification proves acceptance; a checkpoint preserves the verified or partial state.

### 14.2 Stable identifiers

Use immutable, feature-prefixed IDs to avoid collisions across projects. Example prefix F-023:

| Entity           | ID example         |
| ---------------- | ------------------ |
| Feature          | F-023              |
| Runbook instance | F-023-RB-01        |
| Requirement      | F-023-REQ-001      |
| Phase            | F-023-PH-01        |
| Milestone        | F-023-MS-01        |
| Task             | F-023-T-001        |
| Subtask          | F-023-T-001-S01    |
| Step             | F-023-T-001-S01-01 |
| Test case        | F-023-TC-001       |
| Finding / defect | F-023-DEF-001      |
| Risk             | F-023-RISK-001     |
| Decision         | F-023-DEC-001      |
| Checkpoint       | F-023-CP-001       |

Preserve existing valid repository IDs rather than renumbering them. Do not reuse retired IDs. If a task moves to a different phase, retain its ID. Reference IDs across documents. Steps need IDs only when useful for evidence or recovery.

### 14.3 Dependencies and scheduling

- Record explicit prerequisite IDs, readiness conditions and expected deliverables.
- Default to verified prerequisites before dependent execution; document justified sequencing exceptions for integrated validation.
- Never schedule a dependent task solely because its predecessor's code exists.
- Validate dependency references and cycles at planning and after approved scope changes.
- Flag external dependencies and responsible owners. Block only affected work.
- Parallelize only when contracts, shared resources, file ownership and integration responsibilities are clear.

### 14.4 Lifecycle, task and test states

Feature lifecycle stages: DISCOVERY, REQUIREMENTS, ARCHITECTURE, PLANNING, IMPLEMENTATION, VERIFICATION, COMPLETED.

Approval states: DRAFT, AWAITING_APPROVAL, APPROVED, REJECTED, SUPERSEDED.

Task states (authoritative in TASKS.md):

| Status      | Meaning                                                             |
| ----------- | ------------------------------------------------------------------- |
| PENDING     | Approved scope, not started                                         |
| IN_PROGRESS | Work started, not ready for final verification                      |
| IMPLEMENTED | Changes ready, verification outstanding                             |
| VERIFIED    | Required acceptance criteria supported by valid evidence            |
| BLOCKED     | Work or verification cannot proceed; reason and dependency recorded |
| FAILED      | Attempt failed; defect or cause recorded                            |
| SKIPPED     | Explicitly approved omission; rationale and impact recorded         |
| CANCELLED   | Removed from scope by authorized decision                           |

Normal task transition: PENDING → IN_PROGRESS → IMPLEMENTED → VERIFIED. Tasks can return to IN_PROGRESS after a failure or invalidated evidence. Do not duplicate a task status called COMPLETED when VERIFIED is sufficient; COMPLETED describes the overall feature closure. Test statuses remain separate as defined in Section 9.3.

Priority: P0 = critical/immediate blocker, P1 = high, P2 = normal, P3 = optional/deferred. Separate priority from defect severity and record rationale where material.

## 15. Reusable templates

Instantiate these templates within the existing canonical documents, or an approved dedicated operational runbook when appropriate. Replace placeholders with actual findings and approved details. Omit irrelevant fields only with a short reason where material. Template examples are not real tasks or evidence.

### 15.1 Complete execution plan / runbook instance

```markdown
# [Feature or operation title] — Execution Runbook

## Metadata

- ID:
- Revision:
- Owner / reviewer:
- Created / last updated:
- Plan approval state:
- Authorized execution mode:
- Target environments:
- Related requirement/architecture IDs:
- Approved by / approved revision / date:

## 1. Objective

- Problem and purpose:
- Intended outcome:
- Success metrics:

## 2. Scope

- In scope:
- Out of scope:
- Assumptions and constraints:
- Known unknowns:

## 3. Requirements and technical references

- Approved requirement IDs:
- Architecture decisions:
- Affected apps, modules and consumers:
- Existing code/design standards and source paths:
- Data and interface contracts:

## 4. Prerequisites

- Tools and versions:
- Access and permissions:
- Required configuration names (no secret values):
- Dependencies and owners:
- Test data and environment:
- Baseline checks:
- Backup/recovery readiness, if applicable:

## 5. Execution strategy

- Phase and milestone order:
- Dependency graph:
- Parallel groups / file ownership:
- Approval gates:
- Risk register:
- Checkpoint frequency:

## 6. Phase index

| Phase ID | Objective | Milestone IDs | Dependencies | Exit criteria | Approval gate |
| -------- | --------- | ------------- | ------------ | ------------- | ------------- |
| [ID]     | [Goal]    | [IDs]         | [IDs]        | [Evidence]    | [Gate]        |

## 7. Phase details

[Use phase template for each phase; reference task ledger by ID.]

## 8. Verification strategy

- Requirement-to-task-to-test mapping:
- Test environments and data:
- Required commands and acceptance thresholds:
- Regression, security and performance checks:
- UI/design/accessibility coverage:
- Evidence links (actual results in TEST_REPORT.md):

## 9. Failure handling and rollback

- Stop conditions:
- Safe retry rules:
- Recovery procedure:
- Escalation owner:
- Recovery verification:

## 10. Definition of done and release gates

- Required acceptance criteria:
- Required verification:
- Known exceptions / disposition:
- Release authorization and rollback readiness:

## 11. Handoff and sign-off

- Relevant checkpoint IDs:
- Sign-off record:
- Remaining limitations:
- Next action:

## 12. Change history

| Revision | Date | Change | Author / approver |
| -------- | ---- | ------ | ----------------- |
```

### 15.2 Requirement specification

```markdown
### [REQ-ID] — [Requirement title]

- Type: Functional / Non-functional / Constraint
- Source / approval:
- Priority:
- Affected roles / applications:
- Current behavior:
- Required behavior:
- Business rules:
- Inputs / outputs / validation:
- Permissions and data boundaries:
- Edge cases and error behavior:
- Acceptance criteria:
  - Given [context], when [action], then [observable result].
- Explicit exclusions:
- Linked task IDs:
- Linked test IDs:
```

### 15.3 Phase and milestone

```markdown
## [PH-ID] — [Phase title]

- Objective:
- Prerequisite phase/task IDs:
- Entry criteria:
- Affected applications:
- Milestone IDs:
- Task IDs (status in TASKS.md):
- Planned deliverables:
- Risks and mitigation:
- Required checks / test IDs:
- Exit criteria:
- Failure / rollback procedure:
- Approval gate:
- Checkpoint ID / evidence reference:

### [MS-ID] — [Milestone title]

- Deliverable:
- Dependencies:
- Task IDs:
- Measurable completion criteria:
- Verification references:
```

### 15.4 Task, subtask and executable step

```markdown
### [T-ID] — [Action-oriented title]

- Requirement IDs:
- Phase / milestone:
- Application / module:
- Priority:
- Owner:
- Status: PENDING
- Dependencies:
- Relevant source paths:
- Expected files or interfaces affected:

#### Objective

[One clear outcome.]

#### Scope and constraints

[Specific changes; existing architecture/code/design rules; exclusions.]

#### Preconditions

- [ ] [Observable readiness condition]

#### Implementation procedure

- [ ] [Concrete action]
- [ ] [Concrete action]
- [ ] [Add or update relevant verification]

#### Subtask [S-ID] (if necessary)

- Objective:
- Dependencies:
- Steps:
- Deliverable:
- Acceptance criteria:

#### Acceptance criteria

- [ ] [Measurable behavior]
- [ ] [Required invariant or non-regression]

#### Verification

- Test IDs:
- Command or manual procedure:
- Expected results:
- Required evidence:

#### Failure handling / rollback

- Stop condition:
- Safe recovery or N/A reason:
- Escalation:

#### Deliverables and checkpoint

- Actual modified files:
- Verification record references:
- Blockers / limitations:
- Checkpoint ID:
```

For risky or repeatable operational steps, use this more explicit format:

```markdown
#### [STEP-ID] — [Action]

- Environment / working directory:
- Preconditions and authorized permissions:
- Command / exact instructions:
- Expected result:
- Timeout / safe retry conditions:
- Side effects:
- Verification:
- If failure occurs:
- Rollback or recovery:
- Evidence destination:
```

Do not invent runnable commands or assume placeholder paths are valid. Resolve and validate them in the target repository before execution.

### 15.5 Central task ledger

```markdown
| Task ID | Title | Requirement IDs | Phase | Priority | Depends on | Owner | Status | Verification refs | Blocker |
| ------- | ----- | --------------- | ----- | -------- | ---------- | ----- | ------ | ----------------- | ------- |

[Detailed task definitions follow by ID where needed.]
```

Keep authoritative task status in this ledger. A separate plan may show task IDs and their expected work, not an independently maintained conflicting status table.

### 15.6 Verification record

```markdown
### [TC-ID] — [Test title]

- Related requirement / task IDs:
- Test type:
- Priority:
- Environment / device / versions:
- Source revision / artifact hash:
- Preconditions and fixtures:
- Execution date:
- Command / manual steps:
- Expected result:
- Actual result:
- Exit code / observed metric:
- Status: NOT_RUN
- Evidence (sanitized log, test report, screenshot or trace):
- Defect IDs:
- Baseline failure or new regression:
- Limitations / reason not run:
- Retest references:
```

### 15.7 Defect / audit finding record

```markdown
### [DEF-ID] — [Finding title]

- Classification: Confirmed / Potential / Improvement / Unverified
- Severity:
- Priority:
- Affected version / app / module:
- Requirement / task / test references:
- Evidence and reproduction:
- Expected behavior:
- Observed behavior:
- Impact and affected scope:
- Root cause (confirmed or hypothesis):
- Recommended remediation:
- Acceptance and retest criteria:
- Owner / status:
```

### 15.8 Risk and decision log

```markdown
| Risk ID | Description | Likelihood | Impact | Mitigation | Owner | Trigger / response | Status |
| ------- | ----------- | ---------- | ------ | ---------- | ----- | ------------------ | ------ |

### [DEC-ID] — [Decision]

- Context:
- Alternatives and trade-offs:
- Decision and rationale:
- Consequences:
- Affected requirements / architecture / tasks:
- Approved by / date / revision:
- Supersedes:
```

Record durable technical decisions in ARCHITECTURE.md, requirement decisions in MASTER_PLAN.md, and temporary execution notes in HANDOFF.md. Do not create redundant decision logs when those existing documents suffice.

### 15.9 Approval record

```markdown
| Gate    | Scope and revision                   | Decision          | Approver | Date | Conditions / exclusions |
| ------- | ------------------------------------ | ----------------- | -------- | ---- | ----------------------- |
| G1      | Requirements                         | Awaiting approval |          |      |                         |
| G2      | Architecture                         | Awaiting approval |          |      |                         |
| G3      | Execution plan and mode              | Awaiting approval |          |      |                         |
| G4      | Phase exit (repeat per phase)        | Awaiting approval |          |      |                         |
| G5      | Feature sign-off                     | Awaiting approval |          |      |                         |
| Release | Production deployment, if applicable | Awaiting approval |          |      |                         |
```

Approval must come from an authorized owner or previously recorded authorization. Agent assertions are not owner approval.

### 15.10 Handoff / recovery checkpoint

```markdown
## [CP-ID] — [Checkpoint]

- Date:
- Feature / approved plan revision:
- Current lifecycle stage and approval state:
- Authorized execution mode:
- Branch / worktree / commit:
- Working-tree summary:
- Active task IDs:
- Last verified task IDs:
- Completed work:
- Partial changes and relevant paths:
- Verification records and current results:
- Remaining dependencies / blockers:
- Open decisions:
- Operations not safe to repeat blindly:
- Exact next approved action:
- Next approval required:
```

### 15.11 Requirement traceability matrix

```markdown
| Requirement ID | Acceptance criterion ref | Architecture decision IDs | Task IDs | Test IDs | Latest evidence ref | Disposition |
| -------------- | ------------------------ | ------------------------- | -------- | -------- | ------------------- | ----------- |
```

Use a disposition of satisfied, partial, failed, blocked, unverified or approved exclusion. Every approved requirement requires an explicit disposition at closure. Do not conflate test status, task status and requirement coverage.

### 15.12 Final execution report

```markdown
# [Feature / operation] — Completion Report

- Objective and approved scope:
- Plan revision:
- Implemented deliverables:
- Relevant task and requirement IDs:
- Affected applications / files:
- Verification results and evidence:
- Baseline issues and new defects:
- Security, performance, accessibility and design review:
- Known limitations and excluded checks:
- Approved exceptions / remaining risks:
- Deployment status (not deployed / staged / deployed, evidence):
- Final checkpoint:
- Next actions:
- Sign-off:
```

## 16. Definition of ready and definition of done

### Definition of ready — substantial implementation

- [ ] Requirements are clear, testable and explicitly approved.
- [ ] Architecture fits existing systems and is approved.
- [ ] Implementation plan, dependencies and execution mode are approved.
- [ ] Acceptance criteria and required verification are defined.
- [ ] Affected app code/design standards are identified.
- [ ] Environment, access and test prerequisites are available or explicitly bounded.
- [ ] Material risks and rollback/recovery paths are understood.
- [ ] Existing working state is reconciled.
- [ ] The first task is eligible and authorized.

### Definition of done — feature closure

- [ ] Every approved requirement has a traceable disposition.
- [ ] Required tasks are VERIFIED or explicitly excluded with approval.
- [ ] Required tests have actually been executed and meet acceptance criteria; any exception is separately documented and approved.
- [ ] Relevant build, lint, type checks and regression checks pass or documented baseline exceptions are accepted.
- [ ] Business logic, permissions, data integrity and failure paths are verified where applicable.
- [ ] Existing application-specific design system and coding standards are preserved.
- [ ] No unresolved in-scope blocking security or correctness defects remain.
- [ ] Unrelated user changes are preserved.
- [ ] Required migration and recovery verification is recorded.
- [ ] Documentation and actual code agree within verified scope.
- [ ] TEST_REPORT.md, TASKS.md, PROGRESS.md and HANDOFF.md are up to date.
- [ ] Remaining limitations are visible and final checkpoint is recoverable.
- [ ] Owner sign-off and separate release authorization are recorded where required.

For an abbreviated task, apply the relevant subset. Do not use an accepted exception to claim a failed check passed or unverified work is production-ready.

## 17. Quality review of a newly generated execution plan

Before requesting plan approval, check:

1. No requirement is missing, duplicated or silently expanded.
2. Every task has a specific outcome, scope and acceptance criteria.
3. IDs are unique, dependencies resolve, and cycles are absent.
4. Phases have observable entry and exit criteria.
5. Verification covers actual risk, not just compilation.
6. Existing project code/design standards and affected consumers are identified.
7. Security, privacy, data integrity, errors and compatibility are addressed.
8. Risky actions include authorization, stop conditions and recovery.
9. No fabricated commands, file paths, approvals or results appear.
10. A fresh session can identify the next authorized action.
11. The plan and ledger responsibilities are consistent with Section 2.
12. Unresolved questions are explicit, owners are identified where needed, and the plan is proportionate to the task.

## 18. Short commands the repository owner may use

Interpret these as natural-language requests, not invented CLI slash commands.

| User request                                   | Agent action                                                                |
| ---------------------------------------------- | --------------------------------------------------------------------------- |
| Let's brainstorm [feature]                     | Enter discovery; inspect relevant system; discuss, do not code              |
| Finalize requirements                          | Produce a complete specification and request G1 approval                    |
| Requirements approved; design architecture     | Draft technical design; request G2 approval                                 |
| Architecture approved; create runbook          | Generate phase-wise execution plan and task ledger; request G3 approval     |
| Plan approved; implement Phase 1               | Execute controlled next phase; verify and checkpoint                        |
| Plan approved; execute all phases autonomously | Execute all authorized phases, respecting gates and blockers                |
| Proceed to next phase                          | Validate dependencies and current phase exit; continue within authorization |
| Save a checkpoint                              | Reconcile and persist current state                                         |
| Continue from last checkpoint                  | Follow Section 10.2                                                         |
| Perform a final audit                          | Verify requirements, architecture, code/design and evidence                 |
| Audit only                                     | Investigate and report; do not implement fixes                              |
| Fix this small bug                             | Use lightweight procedure if scope and risk permit                          |
| Prepare release                                | Complete release readiness; do not deploy without authorization             |

## 19. Maintenance of this standard

- This file is a permanent, reusable policy; do not replace it with a feature-specific execution plan.
- Change this standard only with appropriate authorization, keeping it consistent with AGENTS.md and existing canonical files.
- Review and improve the process after repeated friction, defects, interrupted sessions or changed tooling.
- Prefer deterministic enforcement through existing CI, linters, tests, shared tokens and permission controls wherever practical. A Markdown instruction is not an enforcement engine.
- Keep examples clearly labeled as templates. Do not let legacy examples become accidental approved requirements.
- For a repository with different technology or operating constraints, adapt the applicable procedures without weakening safety or evidence requirements.

## 20. Standard change history

| Version | Change                                                                                                                                             |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.0.0   | Initial repository execution standard, full and lightweight lifecycle, canonical document integration, templates, verification and recovery rules. |

## 21. Reference guidance

This is a proposed repository-specific standard, informed by common software engineering and operational excellence practices rather than a claim that one universally mandatory runbook format exists.

- Microsoft Azure Well-Architected Framework — Standardize operational tasks: https://learn.microsoft.com/en-us/azure/well-architected/operational-excellence/formalize-operations-tasks
- Microsoft Azure Cloud Adoption Framework — Document cloud operations: https://learn.microsoft.com/en-us/azure/cloud-adoption-framework/manage/azure-management-guide/
- OpenAI Codex — Use applicable AGENTS.md repository instructions and the installed client's documentation for its actual discovery and permission behavior.

**End of standard.**
