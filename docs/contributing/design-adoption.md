# Adopt interaction defaults in an existing project

Use this when upgrading a product or auditing design drift. A new project
starts with the [interaction defaults](../design/interaction-defaults.md).
The receiving team owns its files. Use a reviewed Clutch revision and a
project branch. Keep the diff scoped to actual surfaces.

## Find the rules before editing

From the project root with a Clutch binary that includes the design command:

```sh
mise exec -- bun run clutch design audit
mise exec -- bun run clutch design audit --json
```

For an older wrapper, run the reviewed checkout directly:

```sh
bun "$CLUTCH_ROOT/apps/cli/src/main.ts" design audit --root "$PWD" --json
```

Use the text report to inspect source locations and the JSON for comparison.
This command reads files. A successful scan says nothing about runtime
behavior. Separate suspected conflicts, missing coverage and tested failures.
Read the project's own instructions, product intent, decisions, UX thesis,
invariant registry and journeys. Follow references into the shell, components
and tests. Look for implicit rules in guards, role checks and saved state.
If a framework or language is outside scan coverage, trace its routes manually.

For each affected task, record the guarantee, source location, enforcing code,
proof and migration decision in the existing work item. For example, a sheet
can replace a page while the same user must still confirm a sensitive change.
A lost deep link, skipped confirmation or newly exposed field breaks that
guarantee. Missing proof calls for a test. Resolve a genuine conflict with a
product guarantee before changing it.

## Check the shipped route

Trace the default route to the actual renderer, styles and controls.
Check that its files match `screens.paths` in `clutch.yaml` and the UI
rules in `oxlint.config.ts` and `tools/copy-rules.yaml`. The defaults
cover `apps/web`, `apps/native` and hosts ending in `-web` or `-native`.
Explicit screen paths replace the defaults. Test one real path and one
irrelevant path. Trace a control to its indexed replacement or the
project's own shared API. A project without the starter controls needs
local rules and rendered tests for the controls it ships.

## Check older components

- Compare local sheet and drawer title alignment at phone width. Keep
  decorative marks and centered dialogs independent from the title rule.
- In chat, move working topic, conversation and model selectors beside the
  composer. Keep the transcript scrollable. Remove inert toolbar buttons.
- Review any drawer with scrolling content on both platforms. Use
  `handleOnly: true` and render the handle. Keep a visible dismissal action.
  Test body scrolling separately from dragging the handle. Preserve explicit
  full-panel drag behavior for a dedicated non-scrolling surface.

## Replace conflicting defaults

1. Compare the reviewed guide with local guidance. Port relevant rules into
   the local design authority. Remove obsolete prescriptions from sibling
   guides, generation prompts, review rules and starter examples. Keep local
   terminology, supported platforms, tokens and decisions. Link to one owner
   for each rule. Keep historical records intact.
2. Change the shared shell, components and generators before individual
   screens. Trace a list and a second entry point through detail and back.
   Preserve route identity, permissions, model validation and saved data.
   Upgrade other callers of the same component together. Omit absent features.
3. Run the same audit on the branch, compare findings by rule and file, and
   account for surviving exceptions. Run the project's validation and affected
   journeys. Inspect the [interaction proof](../design/interaction-defaults.md#proof)
   on supported platforms. Record gaps separately from passes. Ship through
   the receiving project's usual review process.

Keep this out of routine delivery. For ordinary changes, extend the nearest
journey and check only the affected behaviors.
