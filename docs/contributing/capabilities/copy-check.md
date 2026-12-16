# Copy check

`check-copy` blocks filler and internal words in the strings of product UI source, such as "click here", "Oops" or "simply". It also blocks error copy that names no next step, such as "The issues could not load.". Each finding names its reason and what to write instead.

## Why

Each extra sentence costs a user attention and hides the one that matters, and an internal word means nothing to them. A check holds the voice rules of the UX thesis that a machine can see. See [the UX thesis](../../design/ux.md#voice-and-copy).

## Detection

`clutch doctor` reports this capability as present when git tracks `tools/check-copy.ts`, and the root `checks` target in `package.json` runs `check-copy`, so it blocks. It is partial when the check only exists or is observed. See the `copy_check` entry in [the registry](./registry.yaml).

## Adopt

1. Take `tools/check-copy.ts` and `tools/copy-rules.yaml` from Clutch.
2. Add the project's own phrases and internal words in `.clutch/copy-rules.yaml`, and the project's own next steps under `error_copy.next_actions`.
3. Add `check-copy` to `observedTargets` in `tools/validate.ts`, then move it to the `checks` target in a later PR, as [observed checks](../setup/checks.md#observed-checks) says.
4. Set `copy_check` to `adopted` in `clutch.yaml`.

## Waive

Set `copy_check` to `waived` in `clutch.yaml` with a reason. A waiver is reasonable when the repository has no user interface.
