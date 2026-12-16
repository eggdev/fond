# Scheduled gardener / maintenance agents

Run a T3 scheduled task each Monday at 14:00 UTC. Follow [weekly gardening](../harness-engineering.md#weekly-gardening), skip while a gardening PR is open, and open one maintenance PR through the normal delivery commands.

## Detection and waiver

Host execution is outside repository detection. Declare this capability `waived` in `clutch.yaml` with the reason. A repository file cannot prove that a T3 schedule exists.
