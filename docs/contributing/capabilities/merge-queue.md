# Merge queue / merge trains

GitHub merge queues are retired here. `bun run pr merge` runs the judge in the session and merges as the user once `validate` passes on the head. The checks that a queue would run on the merged result, `journeys`, `secrets`, `commits` and `sast`, run on `main` after the merge. The Sprig promoter verifies each commit there, reverts the change that breaks it, and then releases and deploys. See [delivery](../delivery.md#checks).

## Detection and waiver

Host execution is outside repository detection. Declare this capability `waived` in `clutch.yaml` with the reason. A repository file cannot prove that a T3 schedule exists.
