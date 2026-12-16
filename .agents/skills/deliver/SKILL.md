---
name: deliver
description: Implement, review and verify one agreed task through its authorized local, PR, merge or release destination. Use for feature/fix work or resuming an existing task. Use audit-codebase for findings and setup-verification for creating verification tooling.
---

# Deliver

## Recover and decide

Read agent guidance, project intent, owning code and the existing task record.
Inspect the checkout before editing. Use [task records](./references/task-records.md)
for one authoritative brief, evidence and resume point; do not invent a ticket.

Extract outcome, acceptance criteria, exclusions, destination and permissions.
An issue with `owner: agent` ends merged to `main`. Any other unspecified
destination means a verified local result, not merge or release.
A plain task request does not authorize an unattended queue.

Before asking anything: reuse a settled decision; look up observable facts;
choose reversible implementation details yourself. Ask only an unresolved product,
access, cost or retention decision that blocks the task. The owner decides the
product and proof decides the code: see
[proof gates code](../../../docs/principles/proof-gates-code.md). Finish independent
work before you ask, because the question holds the turn. Do not ask for approval of routine next steps.

### Ask the owner

Ask in this session's own thread, with the question tool, so T3 shows the
thread as waiting. A PR label, a PR comment or a review request does not reach
the owner. The question tool holds the turn until the owner answers, so finish
the work that does not depend on the answer first. Use one fixed form:

```markdown
## Goal

Sign-up needs an email check, and the budget is 3 clicks.

## Options

A. Check the email on a later screen. B. Add a fourth click.

## What each option changes for users

A keeps 3 clicks. B stops a typo before the account exists.

## My pick

A, because the budget is the product's promise.
```

An approval ask uses the same form. The options are approve and hold.

The owner stops at most 2 times a day. Put a question that can wait into the
next stop, and ask once for each decision, and once for each head that needs an approval. A lane does not ask. It puts the
question at the end of its reply, and the coordinator asks once.

When the session has no question tool, such as when the owner does not run T3,
open one issue in the same form:
`mise exec -- bun run pr ask --title "<the question>" --body-file <file>`. It
labels the issue `needs-owner` and assigns the owner. It refuses a section with
no text. Read the answer on the issue, and close it with `gh issue close <n>`.

When the issue says `hand_test: yes`, ask the owner to test it after it deploys,
with its link. The merge does not wait for that test.

After the owner answers, write the answer into the issue or project intent, so
no agent asks again. Then merge on proof. A held path still needs the owner's
approval, so give the approve link in the thread: the PR's URL plus `/files`. A push that changes
the diff drops the approval. When the owner approved as well, do not push the
answer. Write it in a follow-up PR after the merge.

For ambiguous reports or unfamiliar modules, follow
[research and design](./references/research-and-design.md). Trace the entry point,
test the competing explanations, and stop once the next step is justified.

## Implement

When `factory/workflows/` exists, drive scoped work through the verified factory
workflows (`mise exec -- bun run clutch workflow run plan|implement|review --ticket <id>`
or `--issue <id>`). In an owner-driven session, follow the stages declared by the
`implement` workflow before opening or updating the PR.

Use existing repository tools and preserve unrelated work. Apply
[skill selection](./references/skill-selection.md) only for the task's current
stage. A missing optional craft skill does not excuse missing runtime proof.

Select the needed runtime before starting it:

- Library/CLI: exercise the public boundary with disposable inputs and real
  dependencies. Start no web stack solely to satisfy a template.
- Isolated journey runner: let it own setup and teardown; do not start a duplicate.
- Interactive web/native journey: use verify's launch and doctor, then the
  supported browser/device tool. A busy foreign port is a conflict.

Use the local `.agents/skills/verify/SKILL.md`. If absent or missing a required
journey, invoke setup-verification to establish or extend it; then return to
delivery. Never create verify-<project> or a parallel lifecycle runner.

Group findings about the same behavior into one review round. Before editing,
write focused tests for the failing cases, nearby boundaries and cases that
must keep working. Run them locally while iterating. Review the combined diff,
run the required verification on that revision and push the verified fixes
together. A new failure or an independent change can start another round.

Implement reviewable increments, run focused checks, review the diff and correct
confirmed defects. Record unrelated findings without expanding scope. For
persisted state or installed clients, exercise supported older state as well as
fresh fixtures. UI work needs action/result proof on the affected platform;
browser emulation and compilation do not establish native interaction.

Use [research and design](./references/research-and-design.md) to test an open
design choice. Choose the direction before the code. A new visible feature or
a material UI change starts from an adopted
[design proposal](../design-proposal/SKILL.md). A routine visible change needs
none: write `routine: <reason>` in the PR's Intent section, such as
`routine: copy fix inside the adopted settings spec`. `pr merge` refuses a
visible change with neither: see [direction](./references/pull-requests.md#direction).
Build each visible change
against the [UX thesis](../../../docs/design/ux.md) and
[DESIGN.md](../../../DESIGN.md). A feature is not done when it only works: each
state is designed and shown on screen. Check the
[PR scope requirements](../../../docs/contributing/delivery.md) for new features.

## Verify and finalize

Run the affected proof and the repository gate. Record the criterion, environment
and observed result. A test selection that runs nothing proves nothing. Follow the
[verification record](./references/pull-requests.md#verification-record) for when to
run flows and what makes a receipt count.

Classify failures as product defect, harness gap or prerequisite. Correct
in-scope defects and rerun the affected path. Stop repeating an unchanged
experiment. After three failed fix rounds on the same check or blocker,
[ask the owner](#ask-the-owner), as the
[three-round rule](../../../docs/contributing/delivery.md#evidence-before-handoff)
says. Never hide the failure.

Finalize every review session on success, failure, cancellation or blockage.
Verify owned resources were released; quarantine uncertain cleanup before reuse.
Keep a live session only when explicitly requested, with its timeout/extension
policy. A working preview deployment is not permission to retain a local server.

## Complete the destination

Continue only through authorized destinations. When `sprig.land` in `clutch.yaml`
is not `off`, a change at or below its tier that a user cannot see lands with
`mise exec -- bun run pr land`: see [land](./references/pull-requests.md#land).
Commit the task as `done` and a changeset on the branch first. Run `land --dry-run` when you
want the gates without the push. When `land` refuses a change, follow what it
prints: it names the next step. A one-way-door path, a visible change, a change
that the owner decides on and any change that the owner wants to see goes
through a PR.

Use the [pull request workflow](./references/pull-requests.md) for opening, stacking,
merging and recovering releases. The session that opens the PR follows
[babysit-pr](../babysit-pr/SKILL.md) through merge or an owner decision.
Never substitute a background schedule for this handoff. Verify the actual
destination, not only submission or a build job.

Delegated children return their result to the parent rather than watching
independently.

When a lane runs the work as stage agents, follow the hand-off contract in
[stage agents](../../../docs/contributing/stage-agents.md).

For a Linear issue, deliver-linear owns intake, status and its configured review
gates; this skill owns implementation. A Todo transition grants a PR; the merge
follows the repository's auto-merge rules, through `pr merge`, or `pr land`
under Sprig.

Mark done only when the destination and required proof exist. Missing proof
stays failed/unverified with its prerequisite. Owner review is a state only
when an actual owner judgment remains. Report usable result, evidence and
material limits; update the task before yielding or compaction.

Continue to another task only within an explicitly authorized queue. Skills and
Markdown do not run in the background without a configured host execution path.
