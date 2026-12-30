---
name: verify-fond
description: Choose Fond web, Worker, native and physical device checks using the shared verify executor.
---

# Verify Fond

## Launch

Use the existing `verify` executor from the worktree root. Choose an unused port for this checkout. A busy listener belongs to someone else.

```sh
export PORTLESS_STATE_DIR="$PWD/.state/portless"
export PORTLESS_PORT=15835 PORTLESS_TAILSCALE=0
config=.agents/skills/verify/verification.json
python3 tools/verification/verify.py --config "$config" list
```

## Doctor

Run `mise exec -- bun install --frozen-lockfile` and `python3 tools/verification/verify.py --config "$config" doctor`. Check Chromium and WebKit with `mise exec -- bunx playwright install --dry-run chromium webkit`. Use fresh test accounts. The runner owns server startup and assigns isolated organizations.

## Drive

Pick a flow in the [feature map](references/features/README.md). Run `python3 tools/verification/verify.py --config "$config" run workout-flow` or substitute another listed flow. For the complete web gate run `mise exec -- bun run journey --all` followed by `mise exec -- bun tools/check-primitives-proof.ts`.

## Evidence

Record the SHA, flow, platform and outcome. Inspect `.state/verification`, `test-results/journeys/measures` and `test-results/visual`. Compare phone 390×844 and desktop 1440×900. Mark missing native runs UNVERIFIED. Physical HealthKit and BLE Peloton require dev-hub devices. Never use web labels as hardware evidence.

## Cleanup

Run `python3 tools/verification/verify.py --config "$config" stop` after interruption. Stop only the proxy started with this checkout’s port and state directory using `mise exec -- bunx portless proxy stop`. Leave other worktrees and device sessions untouched.

## Helpers

Use `mise exec -- bun test ./infra/cloudflare-do-sync/tests/production-auth.test.ts` for the deployed entry point with isolated SQLite. Run `mise exec -- bun run validate` for the repository gate.
