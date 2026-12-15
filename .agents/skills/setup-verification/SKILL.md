---
name: setup-verification
description: Create or maintain the single committed project-local verify skill, or author a missing verification journey. Use when verification tooling is absent, stale, or lacks proof for a requested behavior. To execute existing flows, use the project's verify skill instead.
---

# Set up verification

Produce one `.agents/skills/verify/SKILL.md` with `name: verify` per repository.
It serves every project surface; select platform and flow inside it. Only this
authoring workflow creates that skill. Delivery executes it rather than inventing
another verify-<app> directory.

## Choose the operation

1. Read agent guidance, the requested outcome, existing verification commands and
   configured flows. Recover relevant prior decisions; source behavior is evidence,
   not permission to redefine expected results.
2. Existing verify covers the request: hand execution to it. Do not regenerate.
3. Missing behavior: follow [journey authoring](./references/journey-authoring.md).
   For a core journey, start from its template in
   [core-journeys/](./references/core-journeys/).
4. Existing verify is stale: follow [maintenance](./references/maintenance.md).
5. No verify exists: discover the real surface and generate it below. If an older
   project-specific verification skill exists, migrate its working flows into
   verify and update callers together; do not create a second executor.

Inputs are the repository, acceptance criteria and existing controls. Completion
is committed, discoverable tooling with one executed journey and explicit gaps,
or a precise prerequisite. No deployment, paid service or schedule is authorized.

## Retained web and native journeys

Write one `features/<feature>/journeys/<id>.journey.ts` declaration using
`journey(title, steps)` and the shared step builders. Web runs it with
Playwright; native compiles it to a generated flow. Do not create a second
platform script. Discovery registers the declaration; a verify flow selects
it when retained evidence is needed. `Contract:` names records, commands or
loads in `contract.json`, never a doc path.

Core templates are drafts. Replace their placeholders with the complete real
UI sequence and literal inputs, including an unused account address and owned
cleanup. Create the account through screens; do not seed or preauthenticate it.
Keep `State: draft` until execution passes. The shared vocabulary has no inbox
or payment-clock step. If the goal needs one, extend both drivers or report
the missing prerequisite; a placeholder button does not prove that interaction.

## Discover from the repository

Identify the real entry point: library API, CLI, service, web or native.
Find startup, readiness, version/build identity, fixtures, driver and cleanup.
For a library use its public API and real storage; no app server is needed.
For isolated test runners let them own their stack. Start an interactive stack
only when the selected journey needs it.

Prefer established project commands. Record occupied ports or foreign resources
as conflicts, never silently adopt or kill them. Check native binary, bundle and
API identity independently. A local lock is not a host-wide simulator lease;
native driving needs the enforced shared lease, not merely a preflight check.

## Copy what users do

When the project has PostHog, read its recordings of the flow before you write
the journey steps. Without PostHog, skip this step.

1. List the recent recordings that pass through the flow's first screen:
   `GET /api/projects/<project id>/session_recordings` on the PostHog API, with
   the personal API key from the project's secrets.
2. Pick 5 to 10 of them across devices. Read the events of each one in order:
   `POST /api/projects/<project id>/query` with a HogQL query on its
   `$session_id`.
3. Add what users do as journey steps: the real order of screens, the devices,
   and the detours, such as the back button or a second try.

Keep the recordings and their user data out of the repository. Put only the
steps into the journey.

## Generate one executor

Write verify with no placeholder commands. Its frontmatter names the project,
surfaces and triggers. Include:

- Select: acceptance criterion → existing flow → smallest sufficient proof.
- Launch/doctor: exact commands and observable readiness; say when no server exists.
- Drive: real commands/selectors, fixture ownership and side effects. For changed UI, cover the applicable [interaction proof](../../../docs/design/interaction-defaults.md#proof), especially return state and canceled gestures.
- Evidence: action, expected/observed outcome, source/build identity and durable path.
- Cleanup: release owned resources on success and failure; explicit human holds
  have a lifetime. Preserve evidence and quarantine uncertain cleanup.
- Limits: unrun surfaces and prerequisites; tests and native proof remain distinct.

Commit the executor, flow configuration, referenced helpers and retained journeys.
Use the runner's flow list for discovery, not a separate Markdown feature index.
Keep prose for proof limits and prerequisites. Create the Claude symlink when the
repo uses that discovery mechanism. Monorepos still have one verify entry point.

Reuse an existing maintained lifecycle tool. This repository's shared fallback is
[tools/verification/verify.py](../../../tools/verification/verify.py); its
[configuration](./references/configuration.md) defines the executable contract.
Generated verify must remain usable without this authoring skill. If another
repository needs a helper, commit it under its tools directory with its tests;
never reference a private global path or copy another lifecycle daemon.

## Prove and hand off

Follow the generated instructions cold: select, doctor, execute one real mapped
journey, retain action/result proof, clean up, then check evidence survived.
A description or a zero-test selection is not an executed journey. Exercise a
negative control that the check must catch, then restore it and rerun. Keep
destructive controls in disposable fixtures, not the owner's live data.

Report each flow as passed, failed, prerequisite missing or not run. A draft is
not an operational handoff. Source drift, driver gaps and product regressions are
different findings; do not weaken expectations or change product code during
maintenance unless the owner separately authorized that fix.

Design influences and the boundaries we retained are in
[design sources](./references/design-sources.md). Future upkeep uses this skill's
maintain operation; routine reviews use verify. Do not enable recurring work merely
because the skill exists.
