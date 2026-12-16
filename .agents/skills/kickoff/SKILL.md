---
name: kickoff
description: Onboard new or existing projects. Asks only the product decisions (intent, users, experience, tenancy and auth, storage, platforms, hosting), ships the first generated feature with a green web journey, and turns the rest of setup into tracker issues. Use when KICKOFF.md exists, or when the user says kickoff, define the project, or start a new project.
---

# Kickoff

You turn the owner's idea into a product with one shipped feature. The owner
talks about the product once. Kickoff asks only the decisions that no default
can make, builds the first feature, and files every other setup task as a
tracker issue. It is done when the first feature has a green web journey.

The docs are the state. Each `<!-- kickoff: … -->` slot is a question that is
still open. This command lists them, so a new session can resume:

```sh
mise exec -- bun tools/check-kickoff-slots.ts --list
```

A slot that is not a product decision does not hold kickoff. Fill it from a
default or from evidence, or defer it to a tracker issue at close. A deferred
slot reads `<!-- kickoff: deferred to CL-012: … -->`, and the slot check
accepts it while that issue is open.

## Rules of the interview

1. **Checklist first.** Collect the decisions together using
   [the setup checklist](./references/setup-checklist.md). Options and toggles
   are welcome here.
2. **Then one product question at a time.** Number each question. Ask in
   prose and let the owner answer in their own words. Skip a choice the
   checklist settled. Ask only about a missing detail or a real conflict.
3. **Do routine setup yourself.** Fill facts from evidence and apply defaults
   without asking. For a product decision, show a draft and ask what is wrong
   with it.
4. **Look up facts. Ask for decisions.** Before you ask, read the code, the
   docs and the vendor pages. Bring the price, the deploy model and the local
   test runtime with each vendor proposal. Never ask the owner for a fact you
   can find.
5. **Converge.** Before you ask, classify the item as settled, implementation
   choice, blocking owner decision or follow-up. Apply settled answers and
   routine choices. Ask only the blocking owner decision. File each follow-up
   as an issue at close.
6. **Keep moving.** State what was recorded, then do the next independent
   setup action. End with a question only when its answer is needed.
7. **Write as you go.** Write defaults and verified facts directly. Write product
   decisions as soon as the owner agrees. Do not hold answers until the end.
8. **"Not yet" is an answer.** When the owner defers a topic, add it to "Later,
   not now" in project intent, and move on.
9. **No loopholes in the product.** Do not propose exceptions, a
   "pre-production mode" or a list someone must maintain by hand. The owner
   rejects them. A setup task filed as a tracker issue is not a loophole: the
   issue names the work, and the slot check holds the doc to it.
10. **Principles are fixed.** Pages in `docs/principles/` come from the
    template. Do not edit them in kickoff. A project fact goes in a project
    page, and the principle links to it.
11. **Keep what works.** The code and docs that exist are where you start.
    Keep an established provider, framework, convention or pipeline unless a
    written requirement conflicts with it. Name that conflict before you
    propose a replacement. An off choice or a template default never permits
    you to delete working behavior. The owner decides each removal. The notes
    example of a new project is the one exception: kickoff replaces it.

The [question bank](./references/question-bank.md) holds prompts for each
decision. It is not a script.

## Entry points

Run this skill in the session the owner opened in the project, with any agent
that can read this file. `$kickoff`, `/kickoff` and "follow
`.agents/skills/kickoff/SKILL.md`" all start it. Do not launch another agent
from this session.

For a new project without an install manifest, start phase 0 below. Its
first step strips Clutch's own records from the template copy. For an
existing project, the installer switches the project's checkout to the new
branch `template/install`. Do all kickoff work on that branch. When the
checkout is on another branch, run `git switch template/install` first. Read
`.template-install/manifest.json` before you start:

- `survey`: follow [existing-project-survey.md](./references/existing-project-survey.md).
  When it sets `interview`, continue with the owner in this session.
- `interview`: follow [existing-project.md](./references/existing-project.md).
  It changes phase 0, replaces phase 2 with Reconcile and changes phase 3.
  When it sets `migrate`, continue the migration in this session.
- `migrate`: follow [existing-project-migrate.md](./references/existing-project-migrate.md).
  When it needs an owner decision, return to the interview in this session.

`kickoff survey`, `kickoff interview` or `kickoff migrate` runs that one
stage and stops at its handoff. Without a stage name, continue through the
stages until you need the owner. Do not ask the owner to run the installer
again between stages.

When you stop early, keep the manifest, so that another session can resume.
An unknown stage is an error. Report it and do not start again from the
beginning. When the manifest and `KICKOFF.md` are both gone, kickoff is done.
Do not start it again on your own.

The install commits come before `validate` passes. For those commits only, use
`git -c core.hooksPath=/dev/null commit ...`, unless the CLI runner already
sets it. Do not change the Git configuration. The migration ends with the
full gate.

## Phases

### 0. Read

1. Run `mise exec -- bun tools/prereqs.ts`. It shows in one screen which of
   Docker, `act`, the Claude CLI and its login, Tailscale, the `gh` login,
   mise and the device pool this machine has, and what each missing one
   blocks. Tailscale only affects sharing dev URLs on the tailnet. Local HTTPS
   still works. Tell the owner what is missing and go on: it gates nothing.
2. In a new project, start a branch with `git switch -c kickoff`. Run
   `mise exec -- bun tools/kickoff-strip.ts`, then `mise exec -- bun install`,
   and commit the result as `chore: strip Clutch records`. The strip reaches
   `main` with the first feature, in one pull request.
   `gh repo create --template` copies Clutch's tracker, friction log,
   changelog, pending changesets, fleet, baselines, local CI and benchmarks.
   The script applies `strip:` in `clutch.files.yaml` (keeping `factory/` minus
   `factory/benchmarks/`, with a generic local `factory/runners/spark.yaml`). It names the project and its ticket prefix in
   `clutch.yaml` after the origin repository: `example/shop` gives `shop` and
   `SHOP`. It refuses in Clutch itself, after an install and after kickoff, so
   skip it when it refuses.
3. Register the repository with local CI, as
   [add a repository](https://github.com/eggdev/clutch/blob/main/apps/local-ci/README.md#add-a-repository)
   says, then apply the ruleset with `mise exec -- bun run clutch ruleset --apply`.
   CI runs on local runners, not GitHub Actions. When the owner has no runner
   yet, file the step as an issue at close.
4. Read `AGENTS.md`, `DESIGN.md`, `KICKOFF.md`, `docs/contributing/project-intent.md`,
   `docs/design/ux.md` and `docs/principles/index.md`.
5. Read `git config user.name`. That is the owner unless they say otherwise.
6. If the repository has code beyond the template, survey it. Draft from the
   code, and ask only what the code cannot answer.
7. Ask one open question: "Tell me what you want to build. Who is it for,
   what do they do with it, and why now? Say as much as you like."

### 1. Decisions

Present [the setup checklist](./references/setup-checklist.md), drafted from
the owner's answer. It holds the only decisions kickoff asks: intent, users,
experience, tenancy and auth, storage, platforms, hosting and the factory. Every other
capability starts off, and a later issue turns it on.

Output:

- In `docs/contributing/project-intent.md`: the core idea, setup choices, owner
  and tracker, users and goals, and optimize for. Fill the other slots of the
  page when the owner's answer covers them. Otherwise defer them at close.
- In `docs/design/ux.md`: the reference interaction, default route and
  screen rows, voice and evidence for each object state. Describe the first
  useful content, next decision, deferred controls and return path.
  Draft each from the owner's answer, and ask what is wrong with the draft.
  The rest of the page is doctrine. Keep it as written.
- In `clutch.yaml`: `coreJourneys:`, `budgets:` and `deploy:`. Read the
  [core journey catalog](../../../docs/contributing/journeys/core.md). Give each
  core journey `status: adopted`, or `status: n/a` and its reason, such as
  "the product has no paid plan". Keep `budgets:` at the template defaults:
  `layoutShift` 0.01, 3 clicks or fewer for sign-up, and `timeToValue` from the
  activation event. A looser budget is an owner decision. `deploy:` names the
  command and the production URL of the hosting choice.
- A decision record from `docs/contributing/decisions/0000-template.md` for
  each product no that the next agent would propose again.

Show the `coreJourneys:` draft with the checklist, and ask what is wrong with
both in one reply.

The template decides the stack. Do not ask about it: Effect on the server,
Effect Schema, Drizzle with Postgres, the sync engine in `packages/sync`, and
Effect UI views on each client host. See
[decision 0007](../../../docs/contributing/decisions/0007-separate-effect-ui-hosts.md).

### 2. First feature

Replace the notes example with the first feature of the product. This is an
expected step. The contract check and the weaker-journey check treat the
removal as no break only while the base is the template's starter: the root
commit that `gh repo create --template` made, with KICKOFF.md and no install
manifest (`starterAt` in `tools/kickoff-strip.ts`). On the same base,
`clutch risk` lets through what the strip itself removes, such as
`.gitleaksignore` and the template owner's login, so the judge does not hold
this pull request for them. So the strip, the removal and the first feature
go in one pull request, and nothing else reaches `main` before it.

1. Pick the feature that reaches the activation event from project intent.
2. Remove the notes example with
   `mise exec -- bun tools/kickoff-remove-example.ts`. It deletes
   `packages/notes` and `features/notes`, unwires them from the routes, the
   lint gate, the tsconfigs, each app, the primitives registry and the verify
   flows, rewrites the native app test, and refreshes the lockfile and the
   contract snapshot. The tree it leaves typechecks, and Home shows a
   placeholder. It refuses unless the branch starts from the starter. Keep
   `packages/access` and the sync engine.
3. Generate the feature with
   `mise exec -- bun nx g @tools/generators:feature <name>`, and its packages
   with their [generators](../../../docs/contributing/setup/nx.md#generators).
   Build the screen inside the workspace shell against `DESIGN.md`,
   `docs/design/ux.md`, [interaction defaults](../../../docs/design/interaction-defaults.md), and
   `emil-design-foundations` (when installed). The owner agreed the screen's
   job in phase 1, so it needs no separate design proposal. The generator
   gives the first feature the starter Home route. Verify this in both hosts.
   Use the [workspace composition](../../../docs/design/workspace.md) to
   replace the empty input with live product data. Show the same realistic
   list, change, recovery and return on phone and desktop. Keep the shared
   controls when the next feature needs the same interaction.
4. Write the feature's journey from the walk of the first screen to the
   activation event. Run it on the web:
   `mise exec -- bun run journey <id>`. It must pass.
5. Run `mise exec -- bunx nx sync` and
   `mise exec -- bun tools/check-contract.ts --write`.
6. File the feature as an issue with `goal:` set to a user goal of project
   intent, so `check-scope` can tie it to the intent. Rename the branch after
   it using the `pr.branchPrefix` configured in `clutch.yaml`:
   `git branch -m <branchPrefix><number>-<feature>`.

A native platform waits for its follow-up issue. The web journey closes
kickoff.

### 3. Close

1. Fill the slots in `AGENTS.md`, `docs/contributing/index.md`,
   `docs/contributing/project-intent.md` and `docs/design/ux.md` that phase 1
   answered. Rewrite
   `README.md` for the product. Rename the root project in `package.json`.
2. File one issue for each follow-up group that applies, with
   `mise exec -- bun run clutch issues new --phase P1 --title "<title>"`, and
   fill its sections. The slot check reads only `.clutch/issues`, so a slot
   defers to one of these issues even when project intent names another
   tracker.
3. Fill each remaining slot that a default or the code answers. Defer each
   other slot to the issue of its group:
   `mise exec -- bun tools/check-kickoff-slots.ts --defer <id> <file>...`.
   Delete a slot when the product has no such content.
4. Delete `KICKOFF.md` and its line in `AGENTS.md`. This turns on the
   guardrail guard. After that, an agent asks before it edits a guardrail
   file. See [agent hooks](../../../docs/contributing/harness-engineering.md#agent-hooks).
5. Run `mise exec -- bun run validate`. It must pass.
6. Commit as `feat(<feature>): <what the user can do>`, and deliver it with
   the [deliver skill](../deliver/SKILL.md).

The follow-up groups. Each issue links the pages of its group, and the
[question bank](./references/question-bank.md) section that prompts it:

| Group | Pages | When |
| --- | --- | --- |
| Services | The rest of project intent, `docs/contributing/decisions/index.md`, `docs/contributing/architecture/` (index, request context, authorization, data storage, feature flags, API errors, soft delete, MCP, local-first sync), the primitives registry: vendors, languages and invariants | Always |
| Harness | `docs/contributing/setup/`, `testing.md`, `end-to-end-testing.md`, `security.md`, `agent-review.md`, `architecture/styling.md`, `capabilities/codeql-sast.md` | Always |
| Operations | `docs/contributing/operations/`, and `factory_observability` back to adopted in `clutch.yaml` once `clutch metrics` records a baseline | Always |
| User docs | `docs/users/` | Always |
| Guardrails | `.github/CODEOWNERS` owner handle, Codex hook trust, the weekly gardening agent (`harness-engineering.md`) | Always |
| Local CI | Register the repository and apply the ruleset, when phase 0 could not | No runner yet |
| Factory | Configure the machine in `factory/runners/` and check `factory/models.yaml` (or delete `factory/` and waive `factory_as_code` in `clutch.yaml` if the product will not use the factory). | Always |
| Native | `@expo/fingerprint`, the first fingerprint, a native journey and the first device run. See [native builds and devices](../../../docs/contributing/setup/native.md) | iOS or Android is on |
| Remove a host | Delete an unselected Effect UI host, its dependencies and registry entries. See [client architecture](../../../docs/contributing/architecture/client.md) | A platform is off |
