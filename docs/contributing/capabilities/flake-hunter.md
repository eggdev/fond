# Flake hunters / test audit loops

Run the tools tests 20 times each day at 03:41 UTC in a T3 scheduled task, then run `bun tools/flake-hunt.ts <junit-file>`. Run `bun tools/claims-hunt.ts` too. Journey repetition measurement is retired.

## Detection and waiver

Host execution is outside repository detection. Declare this capability `waived` in `clutch.yaml` with the reason. A repository file cannot prove that a T3 schedule exists.
