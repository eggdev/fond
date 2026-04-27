# Archon + BMAD Operating Model for Harness

**Date:** 2026-04-27
**Status:** Proposed foundational workflow for building Harness as a reusable template tool
**Scope:** `/Users/clyde/dev/harness`

## Goal

Build Harness using the same planning and autonomous-development workflow that Harness should eventually make easy for future projects.

Harness is not just another app repo. It is the template/factory for future agent-built TypeScript/Nx projects, so the development process itself must become part of the product doctrine.

## Operating Thesis

Use three layers, each with a distinct job:

1. **BMAD** — planning and product/architecture/story artifacts.
2. **Archon** — deterministic execution harness for AI coding workflows.
3. **Hermes + Linear** — routing, backlog authority, and human-facing coordination.

Do not collapse these roles.

- BMAD decides what should be built and why.
- Archon decides how an agent run proceeds, validates, pauses, resumes, and creates PRs.
- Hermes decides where a request goes and keeps Brendan hands-on without blocking autonomous work.
- Linear remains the durable backlog and priority ledger.

## Why Harness Should Dogfood This

Harness exists to encode agent-primary repo governance:

- correctness > auditability > autonomy
- ticket-first authority
- deterministic gates instead of agent vibes
- repo-owned generators/rules/examples/checks
- explicit risk policy gates
- evidence-backed PRs
- human approval for meaningful architecture/factory decisions

Archon + BMAD should be treated as the first external workflow stack Harness integrates with, not as random automation bolted on later.

## Proposed Repository Additions

### BMAD artifacts

Install BMAD into the repo and keep the generated/core artifacts project-local:

```bash
cd /Users/clyde/dev/harness
npx bmad-method install --modules bmm --tools claude-code --yes
```

Expected repo additions:

- `_bmad/` — BMAD agents, workflows, and module configuration
- `.claude/skills/bmad-*` or equivalent Claude Code integration artifacts, depending on installer output
- project planning artifacts created by BMAD workflows, likely under `docs/` or BMAD-configured output folders

Harness-specific BMAD policy:

- Use **quick-dev** only for small, low-risk changes.
- Use full PRD/architecture/story workflow for anything that changes factory doctrine, generators, gates, package taxonomy, agent workflow, or template behavior.
- Keep `project-context.md` or an equivalent Harness constitution file current so BMAD agents inherit the repo doctrine.
- BMAD output is planning evidence, not implementation authority by itself; implementation authority comes from a ticket/story plus explicit acceptance criteria.

### Archon artifacts

Install Archon CLI locally first, not the server:

```bash
mkdir -p /Users/clyde/dev/tools
cd /Users/clyde/dev/tools
git clone https://github.com/coleam00/Archon
cd Archon
bun install
cd packages/cli
bun link
archon version
```

Add Harness-owned workflows:

- `.archon/workflows/story-to-pr.yaml`
- `.archon/workflows/factory-change.yaml`
- `.archon/workflows/architecture-plan.yaml`
- `.archon/workflows/review-pr.yaml`

Add Harness-owned commands if useful:

- `.archon/commands/explain-risk.md`
- `.archon/commands/prepare-story.md`
- `.archon/commands/check-factory-doctrine.md`

Archon must use isolated worktrees by default. No live-checkout implementation runs except explicit emergency/scratch workflows.

## Core Workflow: Idea to PR

### 1. Intake

Brendan describes intent in Signal or Linear.

Hermes classifies it:

- product/architecture/factory planning -> BMAD workflow
- implementation-ready ticket/story -> Archon workflow
- small admin/repo query -> direct tool call
- ambiguous high-impact change -> ask one clarification question, then create a planning artifact

### 2. Planning

BMAD produces or updates the relevant planning artifacts:

- product brief / PRD for product-facing template capabilities
- architecture doc / ADR for factory decisions
- epics/stories for implementation
- implementation readiness gate for high-impact work

Harness-specific requirement: planning artifacts must explicitly identify whether a change is:

- policy
- preference
- experimental

Policy changes require Brendan approval before implementation.

### 3. Ticket authority

Implementation work should have a Linear issue with:

- goal
- scope
- non-goals
- allowed/prohibited areas
- expected proof
- risk hints
- acceptance criteria
- escalation conditions

For Harness, tickets should be labeled or grouped by workstream:

- planning-system
- archon-integration
- bmad-integration
- factory-governance
- risk-policy-gate
- generators
- template-packaging
- docs/examples

### 4. Archon execution

Hermes starts Archon from the Linear ticket/story:

```bash
archon workflow run story-to-pr \
  --cwd /Users/clyde/dev/harness \
  --branch <ticket-id>-<slug> \
  "Implement <ticket-id>: <title>. Use the ticket, BMAD story, AGENTS/CLAUDE guidance, and Harness constitutions as authority."
```

The workflow should:

1. create/adopt isolated worktree
2. read ticket/story/planning artifacts
3. inspect repo rules and package graph
4. write a plan
5. implement in small steps
6. run deterministic validation
7. run adversarial/spec review
8. summarize risk and proof
9. pause for human approval when required
10. create PR only after proof passes or clearly mark blockers

### 5. Validation

Harness canonical check is currently:

```bash
bun run check
```

The Archon workflow should treat this as the default deterministic gate.

If needed, workflows can call narrower checks first:

```bash
bun run lint
bun run typecheck
bun run test
bun run build
bun run enforce:shape
bun run enforce:boundaries
```

No PR should claim done without evidence from relevant checks.

### 6. Review

Review should be two-stage:

1. spec compliance: did the change satisfy the ticket/story and stay within scope?
2. code/factory quality: does it preserve Harness doctrine and avoid weakening gates?

For factory-policy changes, require human approval before merge.

## Initial Archon Workflows to Author

### story-to-pr.yaml

For normal implementation tickets.

Required nodes:

- `load-authority`
- `plan`
- `implement-loop`
- `run-check`
- `spec-review`
- `quality-review`
- `approval-gate`
- `create-pr`

### factory-change.yaml

For governance/generator/rule changes.

Differences from story-to-pr:

- always require planning artifact
- always require approval gate before implementation if it changes policy
- require docs/examples updates
- require tests for the generator/rule/check itself
- require migration impact notes if it affects generated projects

### architecture-plan.yaml

For decisions before code.

Output:

- docs architecture note or ADR draft
- open questions
- recommended decision
- acceptance criteria for implementation ticket(s)

No code changes except docs.

### review-pr.yaml

For reviewing an existing PR or worktree.

Output:

- correctness findings
- governance findings
- test/proof gaps
- required fixes vs optional improvements

## Harness Template Product Implications

If this workflow works, Harness should eventually ship a template-level version of it:

- default `.archon/workflows/` for generated projects
- default BMAD install/profile guidance
- generated `project-context.md`
- generated `AGENTS.md` / `CLAUDE.md` entrypoints
- canonical validation commands
- risk policy config
- PR template with proof/risk sections
- Linear/GitHub issue template for ticket authority
- examples showing how a new project goes from PRD -> story -> Archon PR

This should be a first-class Harness capability: generated projects inherit an agentic development operating system, not only a package layout.

## Phased Implementation Plan

### Phase 0 — Verify tools locally

- Confirm `archon version` works.
- Confirm BMAD installer works in Harness.
- Confirm Claude Code auth works from the Harness repo.
- Confirm `bun run check` passes before introducing workflow files.

### Phase 1 — Planning substrate

- Install BMAD into Harness.
- Create Harness `project-context.md` or equivalent BMAD context file.
- Run BMAD architecture/planning workflow for the agentic operating model.
- Produce first stories for Archon integration.

### Phase 2 — CLI-only Archon pilot

- Install/link Archon CLI locally.
- Add `.archon/workflows/story-to-pr.yaml`.
- Run one low-risk documentation-only ticket through Archon.
- Verify worktree isolation, status/resume, approval, and PR creation behavior.

### Phase 3 — Factory workflow hardening

- Add `factory-change.yaml`.
- Encode `bun run check` and narrower checks.
- Add review nodes for Harness doctrine.
- Document when workflows require human approval.

### Phase 4 — Hermes routing

- Add a Hermes skill/procedure for `run Harness ticket through Archon`.
- The procedure should resolve Linear ticket -> repo -> branch -> Archon workflow -> status updates.
- Do not remove Linear from the loop.

### Phase 5 — Template productization

- Add generator support so new Harness projects can opt into `.archon/workflows` and BMAD context files.
- Add docs explaining the generated project operating model.
- Add tests that ensure generated workflow files and docs stay current.

## Open Questions

1. Should Harness generated projects include BMAD by default, or offer it as an opt-in generator preset?
2. Should Archon workflows be committed into every generated repo, or referenced as versioned global workflows?
3. Which provider should be canonical for autonomous implementation: Claude Code only, Codex fallback, or workflow-specific provider choice?
4. Should Linear remain required for authority, or should GitHub Issues be supported as a first-class alternative for public repos?
5. How much BMAD output should be committed vs kept as planning scratch?

## Opinionated Defaults

- BMAD should be opt-in at template generation time but enabled for Harness itself.
- Archon workflows should be committed into each repo, because repo-owned workflow is governance.
- Claude Code should be canonical for implementation when available; Codex can review or serve as fallback only after local config is reliable.
- Linear should remain Brendan's personal backlog authority; generated public templates should support GitHub Issues as the portable default.
- Planning artifacts that become implementation authority should be committed. Scratch brainstorming should not.

## Success Criteria

This setup is working when:

- A Harness idea can become a BMAD planning artifact without manual ceremony.
- A BMAD story can become a Linear issue with clear authority.
- Hermes can start Archon against that issue from Signal.
- Archon creates an isolated worktree, implements, validates, reviews, and pauses for approval.
- The final PR has a concise proof/risk summary.
- The same workflow can be included in projects generated from Harness.
