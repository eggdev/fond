#!/usr/bin/env bash
set -euo pipefail

readonly ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../../.." && pwd)"
readonly TEST_ROOT="$(mktemp -d)"
trap 'rm -rf "$TEST_ROOT"' EXIT
mkdir -p "$TEST_ROOT/bin"
readonly CALLS="$TEST_ROOT/calls.log"

cat > "$TEST_ROOT/bin/xcodegen" <<'SH'
#!/usr/bin/env bash
printf 'xcodegen %s\n' "$*" >> "$NO_PHONE_CALLS"
SH
cat > "$TEST_ROOT/bin/npm" <<'SH'
#!/usr/bin/env bash
printf 'npm %s\n' "$*" >> "$NO_PHONE_CALLS"
SH
cat > "$TEST_ROOT/bin/xcrun" <<'SH'
#!/usr/bin/env bash
printf 'xcrun %s\n' "$*" >> "$NO_PHONE_CALLS"
if [[ "$*" == 'simctl list devices available --json' ]]; then
  printf '%s\n' '{"devices":{"com.apple.CoreSimulator.SimRuntime.iOS-26-5":[{"name":"iPhone 17 Pro","udid":"SIMULATOR-UUID","state":"Shutdown","isAvailable":true}]}}'
fi
SH
cat > "$TEST_ROOT/bin/xcodebuild" <<'SH'
#!/usr/bin/env bash
printf 'xcodebuild %s\n' "$*" >> "$NO_PHONE_CALLS"
SH
cat > "$TEST_ROOT/bin/ssh" <<'SH'
#!/usr/bin/env bash
printf 'ssh %s\n' "$*" >> "$NO_PHONE_CALLS"
case "${NO_PHONE_SSH_MODE:-success}" in
  success)
    cat <<'OUTPUT'
schemaVersion=3
items=4
vllm_model_compatibility=passed
gateway_http_exercised=false
app_attest_exercised=false
release_eligible=false
OUTPUT
    ;;
  malformed)
    printf 'vllm_model_compatibility=passed-but-unverified\n'
    printf 'gateway_http_exercised=false\n'
    printf 'app_attest_exercised=false\n'
    printf 'release_eligible=false\n'
    ;;
  duplicate)
    printf 'vllm_model_compatibility=passed\n'
    printf 'vllm_model_compatibility=failed\n'
    printf 'gateway_http_exercised=false\n'
    printf 'app_attest_exercised=false\n'
    printf 'release_eligible=false\n'
    ;;
  failed)
    exit 1
    ;;
esac
SH
chmod +x "$TEST_ROOT/bin/"*

output="$(
  PATH="$TEST_ROOT/bin:$PATH" \
  NO_PHONE_CALLS="$CALLS" \
  FOND_DGX_SSH_TARGET='test-dgx' \
  "$ROOT/verify-no-phone.sh"
)"

[[ "$output" == *'no_phone_gateway=passed'* ]]
[[ "$output" == *'no_phone_simulator=passed'* ]]
[[ "$output" == *'no_phone_private_model=passed'* ]]
[[ "$output" == *'physical_device_exercised=false'* ]]
[[ "$output" == *'app_attest_exercised=false'* ]]
[[ "$output" == *'healthkit_exercised=false'* ]]

python3 - "$CALLS" <<'PYTHON'
from pathlib import Path
import sys

calls = Path(sys.argv[1]).read_text(encoding='utf-8')
assert 'xcodegen generate' in calls
assert 'npm --prefix ' in calls and 'FondGateway test' in calls
assert 'FondGateway run typecheck' in calls
assert 'FondGateway run build' in calls
assert 'xcrun simctl boot SIMULATOR-UUID' in calls
assert 'xcrun simctl bootstatus SIMULATOR-UUID -b' in calls
assert "xcodebuild test -project" in calls
assert "-destination platform=iOS Simulator,id=SIMULATOR-UUID" in calls
assert "-only-testing:FondTests" in calls
assert "-only-testing:FondUITests/DeterministicJourneyUITests" in calls
assert "ssh -o BatchMode=yes -o ConnectTimeout=10 -o ServerAliveInterval=15 -o ServerAliveCountMax=2 test-dgx timeout --signal=TERM --kill-after=10s 120s ./fond-inference/source/deploy/dgx/spike-runtime.sh" in calls
assert '00008140' not in calls
PYTHON

for mode in malformed duplicate failed; do
  set +e
  rejected_output="$(
    PATH="$TEST_ROOT/bin:$PATH" \
    NO_PHONE_CALLS="$CALLS" \
    NO_PHONE_SSH_MODE="$mode" \
    FOND_DGX_SSH_TARGET='test-dgx' \
    "$ROOT/verify-no-phone.sh" 2>&1
  )"
  status=$?
  set -e
  (( status != 0 ))
  [[ "$rejected_output" != *'no_phone_private_model=passed'* ]]
  [[ "$rejected_output" != *'no_phone_verification=passed'* ]]
done

printf 'no_phone_script_contract=passed\n'
