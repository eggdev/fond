---
name: verify
description: Run Clutch's existing verification flows and retain evidence. Use setup-verification to author or change a flow.
---

# Verify Clutch

<!-- generated-by: setup-verification -->

From the repository root, choose affected flows by running:

```sh
python3 tools/verification/verify.py --config .agents/skills/verify/verification.json list
```

Replace `list` with `doctor`, `run <flow>` or `stop`. Run affected flows
and `mise exec -- bun run validate`. The runner reports its evidence path.
A passing receipt covers its named assertions and platform, not a deployed
app or an untested platform. Report missing prerequisites as unverified.

Web flows need Chromium. Let the runner own lifecycle and cleanup. Do not
start duplicate servers or take over someone else's processes. After abrupt
interruption, use `stop` to reconcile owned resources.

If `list` marks a flow `requiresDeviceDriver`, use the
[native journey runner](../../../docs/contributing/setup/verification.md#where-journeys-run)
with the [device pool](../../../docs/contributing/setup/native.md#the-device-pool).
Supply the opened device's bound `AGENT_DEVICE` command. Keep device
ownership explicit. Embedded release proof uses committed source, an installed
release build, the owned API and no Metro. For recovery after an outage, prove
that pending data survives relaunch and reaches the server.

For changes to the installer export, exercise the CLI against a disposable
repo from the actual candidate commit. Fixture installs do not prove what
the committed template exports.
