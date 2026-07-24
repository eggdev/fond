#!/usr/bin/env bash
set -euo pipefail

readonly ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
readonly DGX_SSH_TARGET="${FOND_DGX_SSH_TARGET:-clydeedgar@spark-27d2.local}"

for command in xcodegen npm xcrun xcodebuild python3 ssh; do
  command -v "$command" >/dev/null || {
    printf 'verify-no-phone: missing required command: %s\n' "$command" >&2
    exit 1
  }
done

require_exact_declaration() {
  local expected="$1"
  local key="${expected%%=*}"
  local declarations=0
  local matches=0
  local line
  while IFS= read -r line; do
    if [[ "$line" == "$key="* ]]; then
      ((declarations += 1))
      [[ "$line" == "$expected" ]] && ((matches += 1))
    fi
  done <<< "$model_output"
  if (( declarations != 1 || matches != 1 )); then
    printf 'verify-no-phone: expected exactly one %s declaration\n' "$expected" >&2
    exit 1
  fi
}

cd "$ROOT"
xcodegen generate
npm --prefix "$ROOT/FondGateway" test
npm --prefix "$ROOT/FondGateway" run typecheck
npm --prefix "$ROOT/FondGateway" run build
printf 'no_phone_gateway=passed\n'

simulator_id="${FOND_SIMULATOR_ID:-}"
if [[ -z "$simulator_id" ]]; then
  simulator_id="$({ xcrun simctl list devices available --json; } | python3 -c '
import json
import sys

devices = [
    device
    for runtime_devices in json.load(sys.stdin)["devices"].values()
    for device in runtime_devices
    if device.get("isAvailable", True) and device.get("name", "").startswith("iPhone")
]
preferred = next((device for device in devices if device.get("state") == "Booted"), None)
preferred = preferred or next((device for device in devices if device.get("name") == "iPhone 17 Pro"), None)
preferred = preferred or (devices[0] if devices else None)
if preferred is None:
    raise SystemExit("verify-no-phone: no available iPhone simulator")
print(preferred["udid"])
')"
fi

xcrun simctl boot "$simulator_id" 2>/dev/null || true
xcrun simctl bootstatus "$simulator_id" -b
xcodebuild test \
  -project "$ROOT/Fond.xcodeproj" \
  -scheme Fond \
  -destination "platform=iOS Simulator,id=$simulator_id" \
  -only-testing:FondTests \
  -only-testing:FondUITests/DeterministicJourneyUITests
printf 'no_phone_simulator=passed\n'

model_output="$(
  ssh -o BatchMode=yes -o ConnectTimeout=10 \
    -o ServerAliveInterval=15 -o ServerAliveCountMax=2 \
    "$DGX_SSH_TARGET" \
    'timeout --signal=TERM --kill-after=10s 120s ./fond-inference/source/deploy/dgx/spike-runtime.sh'
)"
printf '%s\n' "$model_output"
require_exact_declaration 'vllm_model_compatibility=passed'
require_exact_declaration 'gateway_http_exercised=false'
require_exact_declaration 'app_attest_exercised=false'
require_exact_declaration 'release_eligible=false'
printf 'no_phone_private_model=passed\n'
printf 'physical_device_exercised=false\n'
printf 'app_attest_exercised=false\n'
printf 'healthkit_exercised=false\n'
printf 'camera_exercised=false\n'
printf 'no_phone_verification=passed\n'
