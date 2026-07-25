#!/usr/bin/env bash
set -uo pipefail

readonly SCRIPT_DIRECTORY="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
readonly ROOT="$SCRIPT_DIRECTORY"
readonly EXPECTED_DGX_SSH_HOST='spark-27d2.local'
readonly DGX_SSH_TARGET="${FOND_DGX_SSH_TARGET:-}"
readonly DGX_REPO_ROOT="${FOND_DGX_REPO_ROOT:-fond-inference/source/deploy/dgx}"
readonly RELEASE_DERIVED_DATA="$ROOT/build/release-gate/DerivedData"
readonly STAGES=(
  preflight
  deployment-contracts
  project-generation
  gateway-unit
  gateway-integration
  gateway-typecheck
  gateway-build
  swiftlint
  swift-unit
  release-simulator-build
  release-binary
  deterministic-ui
  live-dgx-canary
  source-integrity
  physical-acceptance
)
STAGE_STATUSES=()
for _ in "${STAGES[@]}"; do
  STAGE_STATUSES+=(not-started)
done

physical_requested=false
case "$#" in
  0) ;;
  1)
    [[ "$1" == '--physical' ]] || {
      printf 'verify-release: usage: ./verify-release.sh [--physical]\n' >&2
      exit 2
    }
    physical_requested=true
    ;;
  *)
    printf 'verify-release: usage: ./verify-release.sh [--physical]\n' >&2
    exit 2
    ;;
esac

fail_message() {
  printf 'verify-release: %s\n' "$1" >&2
  return 1
}

stage_index() {
  local sought="$1"
  local index
  for (( index = 0; index < ${#STAGES[@]}; index += 1 )); do
    if [[ "${STAGES[$index]}" == "$sought" ]]; then
      printf '%s\n' "$index"
      return 0
    fi
  done
  return 1
}

set_stage_status() {
  local index
  index="$(stage_index "$1")" || return 1
  STAGE_STATUSES[$index]="$2"
}

bootstrap_failure() {
  local message="$1"
  fail_message "$message" || true
  set_stage_status preflight failed
  printf 'release_gate=failed\n'
  local index
  for (( index = 0; index < ${#STAGES[@]}; index += 1 )); do
    printf 'stage.%s=%s\n' "${STAGES[$index]}" "${STAGE_STATUSES[$index]}"
  done
  printf 'first_failed_stage=preflight\n'
  printf 'physical_device_exercised=false\n'
  printf 'app_attest_exercised=false\n'
  printf 'healthkit_exercised=false\n'
  printf 'camera_exercised=false\n'
  printf 'release_eligible=false\n'
  exit 1
}

require_unique_declaration() {
  local file="$1"
  local expected="$2"
  local key="${expected%%=*}"
  local keyed_count
  local exact_count
  keyed_count="$(grep -Ec "^${key}=" "$file" 2>/dev/null || true)"
  exact_count="$(grep -Fxc -- "$expected" "$file" 2>/dev/null || true)"
  [[ "$keyed_count" == 1 && "$exact_count" == 1 ]]
}

emit_numeric_declaration() {
  local file="$1"
  local key="$2"
  local keyed_count
  local numeric_count
  keyed_count="$(grep -Ec "^${key}=" "$file" 2>/dev/null || true)"
  numeric_count="$(grep -Ec "^${key}=[0-9]+([.][0-9]+)?$" "$file" 2>/dev/null || true)"
  [[ "$keyed_count" == 1 && "$numeric_count" == 1 ]] || return 1
  grep -E "^${key}=" "$file"
}

report_safe_remote_failure() {
  local file="$1"
  local line
  while IFS= read -r line; do
    case "$line" in
      'smoke-test: '*|'canary_validation=failed:'*|'private-inference-deployment: '*)
        printf 'verify-release: %s\n' "$line" >&2
        return 0
        ;;
    esac
  done <"$file"
  return 0
}

for bootstrap_command in git mktemp rm; do
  command -v "$bootstrap_command" >/dev/null 2>&1 || \
    bootstrap_failure "missing required command: $bootstrap_command"
done

readonly TEMPORARY_DIRECTORY="$(mktemp -d -t fond-release-gate.XXXXXX)"
readonly INITIAL_TRACKED_DIFF="$TEMPORARY_DIRECTORY/initial-tracked.diff"
readonly FINAL_TRACKED_DIFF="$TEMPORARY_DIRECTORY/final-tracked.diff"
readonly PREFLIGHT_OUTPUT="$TEMPORARY_DIRECTORY/preflight.out"
readonly CANARY_OUTPUT="$TEMPORARY_DIRECTORY/canary.out"
readonly PHYSICAL_OUTPUT="$TEMPORARY_DIRECTORY/physical.out"
active_process_pid=''
cleanup() {
  rm -rf "$TEMPORARY_DIRECTORY"
}
cancel_gate() {
  local signal="$1"
  local exit_status="$2"
  if [[ -n "$active_process_pid" ]] && kill -0 "$active_process_pid" 2>/dev/null; then
    kill -s "$signal" "$active_process_pid" 2>/dev/null || true
    wait "$active_process_pid" 2>/dev/null || true
  fi
  exit "$exit_status"
}
trap cleanup EXIT
trap 'cancel_gate INT 130' INT
trap 'cancel_gate TERM 143' TERM

run_interruptible() {
  local capture_file=''
  local filter_physical_markers=false
  if [[ "${1:-}" == '--capture-physical' ]]; then
    capture_file="$2"
    filter_physical_markers=true
    shift 2
  fi
  python3 -c '
import os
import signal
import subprocess
import sys
import time

capture_file = sys.argv[1]
filter_physical_markers = sys.argv[2] == "true"
command = sys.argv[3:]
child = subprocess.Popen(
    command,
    start_new_session=True,
    stdout=subprocess.PIPE if capture_file else None,
    stderr=subprocess.STDOUT if capture_file else None,
    text=bool(capture_file),
)

forwarding = False

def process_group_exists():
    try:
        os.killpg(child.pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    return True


def forward(received_signal, _frame):
    global forwarding
    if forwarding:
        return
    forwarding = True
    try:
        os.killpg(child.pid, received_signal)
    except ProcessLookupError:
        return
    deadline = time.monotonic() + 2
    while time.monotonic() < deadline:
        child.poll()
        if not process_group_exists():
            return
        time.sleep(0.05)
    child.poll()
    if process_group_exists():
        try:
            os.killpg(child.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass

signal.signal(signal.SIGINT, forward)
signal.signal(signal.SIGTERM, forward)
if capture_file:
    assert child.stdout is not None
    with open(capture_file, "w", encoding="utf-8") as captured:
        for line in child.stdout:
            captured.write(line)
            captured.flush()
            if filter_physical_markers and line.startswith(
                ("physical_device_exercised=", "app_attest_exercised=")
            ):
                continue
            sys.stdout.write(line)
            sys.stdout.flush()
return_code = child.wait()
if return_code < 0:
    return_code = 128 - return_code
raise SystemExit(return_code)
' "$capture_file" "$filter_physical_markers" "$@" <&0 &
  active_process_pid=$!
  wait "$active_process_pid"
  local process_status=$?
  active_process_pid=''
  return "$process_status"
}

cd "$ROOT" || bootstrap_failure 'could not enter the repository root'
initial_head="$(git rev-parse --verify HEAD)" || \
  bootstrap_failure 'could not capture the initial Git revision'
readonly INITIAL_HEAD="$initial_head"
if ! git diff --no-ext-diff --binary HEAD -- . >"$INITIAL_TRACKED_DIFF"; then
  bootstrap_failure 'could not capture the initial tracked source diff'
fi

simulator_id="${FOND_SIMULATOR_ID:-}"
validate_deployment_evidence() {
  python3 - "$1" <<'PYTHON'
import json
from pathlib import Path
import re
import sys

evidence = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
expected_keys = {
    "gatewayImageId",
    "vllmImageId",
    "gatewayHealth",
    "listeners",
    "modelManifestSHA256",
    "modelSnapshotContract",
    "tailscaleFunnel",
    "tailscaleServeProxy",
}
if not isinstance(evidence, dict) or set(evidence) != expected_keys:
    raise SystemExit("deployment evidence fields are incomplete")
if not all(
    isinstance(evidence[key], str) and evidence[key].startswith("sha256:")
    for key in ("gatewayImageId", "vllmImageId")
):
    raise SystemExit("deployment image identities are invalid")
if evidence["gatewayHealth"] != "ready":
    raise SystemExit("gateway is not ready")
if evidence["listeners"] != ["127.0.0.1:8000", "127.0.0.1:8787"]:
    raise SystemExit("private listeners are invalid")
if not re.fullmatch(r"[0-9a-f]{64}", evidence["modelManifestSHA256"]):
    raise SystemExit("model manifest identity is invalid")
if evidence["modelSnapshotContract"] != "valid":
    raise SystemExit("model snapshot contract is invalid")
if evidence["tailscaleFunnel"] is not False:
    raise SystemExit("Tailscale Funnel must be disabled")
if evidence["tailscaleServeProxy"] != "http://127.0.0.1:8787":
    raise SystemExit("Tailscale Serve proxy is invalid")
PYTHON
}

verify_remote_deployment() {
  if ! run_interruptible env \
    FOND_DGX_SSH_TARGET="$DGX_SSH_TARGET" \
    FOND_DGX_REPO_ROOT="$DGX_REPO_ROOT" \
    "$ROOT/deploy/dgx/verify-private-inference-deployment.sh" \
    >"$PREFLIGHT_OUTPUT" 2>&1; then
    report_safe_remote_failure "$PREFLIGHT_OUTPUT"
    fail_message 'private DGX deployment verification failed'
    return 1
  fi
  if ! validate_deployment_evidence "$PREFLIGHT_OUTPUT"; then
    fail_message 'private DGX deployment evidence is invalid'
    return 1
  fi
}

run_remote_canary_command() {
  local timeout_seconds="$1"
  local output_file="$2"
  local mode="${3:-}"
  local archive_file="$TEMPORARY_DIRECTORY/canary-runtime.tar"
  local validator_assignments=''
  run_interruptible tar -C "$ROOT/deploy/dgx" -cf "$archive_file" \
    spike-runtime.sh canary-expectations.json || return 1
  if [[ -z "$mode" ]]; then
    local validator_file="$ROOT/FondGateway/dist/canaryValidator.js"
    local validator_sha256
    [[ -f "$validator_file" && -s "$validator_file" ]] || {
      fail_message 'compiled trusted canary validator is missing; run the gateway build'
      return 1
    }
    read -r validator_sha256 _ < <(shasum -a 256 "$validator_file")
    run_interruptible tar -C "${validator_file%/*}" -rf "$archive_file" \
      "${validator_file##*/}" || return 1
    validator_assignments="CANARY_VALIDATOR_FILE=\"\$temporary_directory/canaryValidator.js\" EXPECTED_CANARY_VALIDATOR_SHA256=$validator_sha256 "
  fi
  local remote_command
  remote_command="set -euo pipefail; repo_root=$DGX_REPO_ROOT; case \"\$repo_root\" in /*) deploy_directory=\"\$repo_root\" ;; *) deploy_directory=\"\$HOME/\$repo_root\" ;; esac; temporary_directory=\$(mktemp -d); trap 'rm -rf \"\$temporary_directory\"' EXIT; tar -xf - -C \"\$temporary_directory\"; env -u FOND_CANARY_TEST_MODE -u PROBE_IMAGE_FILE -u PROBE_IMAGE_SHA256 -u CANARY_EXPECTATIONS_FILE -u CANARY_VALIDATOR_FILE -u EXPECTED_CANARY_VALIDATOR_SHA256 ${validator_assignments}FOND_CANARY_DEPLOY_DIR=\"\$deploy_directory\" timeout --signal=TERM --kill-after=10s ${timeout_seconds}s \"\$temporary_directory/spike-runtime.sh\""
  [[ -z "$mode" ]] || remote_command="$remote_command $mode"
  run_interruptible ssh -o BatchMode=yes -o ConnectTimeout=10 \
    -o ServerAliveInterval=15 -o ServerAliveCountMax=2 \
    "$DGX_SSH_TARGET" "$remote_command" \
    <"$archive_file" >"$output_file" 2>&1
}

preflight() {
  local command
  for command in bash cmp env git grep mktemp npm python3 rm shasum ssh strings swiftlint tar xcodebuild xcodegen xcrun; do
    command -v "$command" >/dev/null 2>&1 || \
      fail_message "missing required command: $command" || return 1
  done
  [[ -n "$DGX_SSH_TARGET" ]] || \
    fail_message 'set FOND_DGX_SSH_TARGET to the private DGX SSH target' || return 1
  [[ "$DGX_SSH_TARGET" != *$'\n'* ]] || \
    fail_message 'DGX SSH target must be single-line' || return 1
  [[ "$DGX_SSH_TARGET" =~ ^([A-Za-z0-9._][A-Za-z0-9._-]*@)?${EXPECTED_DGX_SSH_HOST//./[.]}$ ]] || \
    fail_message "FOND_DGX_SSH_TARGET must use the approved private DGX SSH destination: $EXPECTED_DGX_SSH_HOST" || return 1
  if [[ ! "$DGX_REPO_ROOT" =~ ^/?[A-Za-z0-9._/-]+$ ]] ||
    [[ "/$DGX_REPO_ROOT/" == *'/../'* ]]; then
    fail_message 'FOND_DGX_REPO_ROOT must be a safe absolute or home-relative path'
    return 1
  fi
  [[ -x "$ROOT/deploy/dgx/verify-private-inference-deployment.sh" ]] || \
    fail_message 'private inference deployment verifier is missing or not executable' || return 1
  [[ -x "$ROOT/deploy/dgx/verify-release-binary.sh" ]] || \
    fail_message 'Release binary verifier is missing or not executable' || return 1
  [[ -x "$ROOT/deploy/dgx/spike-runtime.sh" ]] || \
    fail_message 'live canary script is missing or not executable' || return 1
  [[ -f "$ROOT/deploy/dgx/test/runtime-scripts.test.sh" ]] || \
    fail_message 'deployment contract test is missing' || return 1
  [[ -f "$ROOT/deploy/dgx/test/verify-release.test.sh" ]] || \
    fail_message 'release gate contract test is missing' || return 1
  [[ -f "$ROOT/deploy/dgx/canary-expectations.json" ]] || \
    fail_message 'canary expectation manifest is missing' || return 1

  simulator_id="$({ xcrun simctl list devices available --json; } | python3 -c '
import json
import sys

requested = sys.argv[1]
devices = [
    device
    for runtime_devices in json.load(sys.stdin).get("devices", {}).values()
    for device in runtime_devices
    if device.get("isAvailable", True)
    and (
        device.get("deviceTypeIdentifier", "").startswith(
            "com.apple.CoreSimulator.SimDeviceType.iPhone-"
        )
        or device.get("name", "").startswith("iPhone")
    )
]
if requested:
    matches = [device for device in devices if device.get("udid") == requested]
    if len(matches) != 1:
        raise SystemExit("configured simulator is unavailable")
    preferred = matches[0]
else:
    preferred = next((device for device in devices if device.get("state") == "Booted"), None)
    preferred = preferred or next((device for device in devices if device.get("name") == "iPhone 17 Pro"), None)
    preferred = preferred or (devices[0] if devices else None)
if preferred is None:
    raise SystemExit("no available iPhone simulator")
print(preferred["udid"])
' "$simulator_id")" || {
    fail_message 'configured iPhone simulator is unavailable'
    return 1
  }

  verify_remote_deployment || return 1

  if ! run_remote_canary_command 30 "$PREFLIGHT_OUTPUT" --preflight; then
    report_safe_remote_failure "$PREFLIGHT_OUTPUT"
    fail_message 'sanitized canary fixture preflight failed on the private DGX'
    return 1
  fi
  require_unique_declaration "$PREFLIGHT_OUTPUT" 'canary_fixture_preflight=passed' || {
    fail_message 'sanitized canary fixture preflight did not report exactly one pass marker'
    return 1
  }
}

run_stage() {
  local stage="$1"
  shift
  printf 'stage_start=%s\n' "$stage"
  printf 'stage_command.%s=' "$stage"
  printf '%q ' "$@"
  printf '\n'
  if { declare -F "$1" >/dev/null && "$@"; } ||
    { ! declare -F "$1" >/dev/null && run_interruptible "$@"; }; then
    set_stage_status "$stage" passed
    printf 'stage_passed=%s\n' "$stage"
    return 0
  fi
  set_stage_status "$stage" failed
  printf 'stage_failed=%s\n' "$stage" >&2
  return 1
}

run_swift_unit_tests() {
  run_interruptible xcrun simctl boot "$simulator_id" 2>/dev/null || true
  run_interruptible xcrun simctl bootstatus "$simulator_id" -b || return 1
  run_interruptible xcodebuild test \
    -project "$ROOT/Fond.xcodeproj" \
    -scheme Fond \
    -destination "platform=iOS Simulator,id=$simulator_id" \
    CODE_SIGNING_ALLOWED=NO \
    -only-testing:FondTests
}

build_release_simulator() {
  run_interruptible xcodebuild \
    -project "$ROOT/Fond.xcodeproj" \
    -scheme Fond \
    -configuration Release \
    -destination 'generic/platform=iOS Simulator' \
    -derivedDataPath "$RELEASE_DERIVED_DATA" \
    CODE_SIGNING_ALLOWED=NO \
    build
}

verify_release_simulator_binary() {
  run_interruptible "$ROOT/deploy/dgx/verify-release-binary.sh" \
    --app "$RELEASE_DERIVED_DATA/Build/Products/Release-iphonesimulator/Fond.app" \
    --platform simulator
}

run_deterministic_ui() {
  run_interruptible xcodebuild test \
    -project "$ROOT/Fond.xcodeproj" \
    -scheme Fond \
    -destination "platform=iOS Simulator,id=$simulator_id" \
    CODE_SIGNING_ALLOWED=NO \
    -only-testing:FondUITests/DeterministicJourneyUITests
}

run_live_canary() {
  verify_remote_deployment || return 1
  if ! run_remote_canary_command 120 "$CANARY_OUTPUT"; then
    report_safe_remote_failure "$CANARY_OUTPUT"
    fail_message 'live DGX canary failed; remote response was suppressed for privacy'
    return 1
  fi
  local declaration
  for declaration in \
    'vllm_model_compatibility=passed' \
    'gateway_http_exercised=false' \
    'app_attest_exercised=false' \
    'release_eligible=false' \
    'canary_schema_version=3' \
    'canary_model_provenance=valid'; do
    require_unique_declaration "$CANARY_OUTPUT" "$declaration" || {
      fail_message "live DGX canary did not report the required $declaration marker"
      return 1
    }
  done
  printf 'canary_schema_version=3\n'
  printf 'canary_model_provenance=valid\n'
  local key
  for key in \
    canary_item_count \
    canary_total_calories \
    canary_total_protein_grams \
    canary_total_carbohydrate_grams \
    canary_total_fat_grams \
    canary_elapsed_milliseconds; do
    emit_numeric_declaration "$CANARY_OUTPUT" "$key" || {
      fail_message "live DGX canary did not report one valid $key value"
      return 1
    }
  done
}

run_deployment_contracts() {
  run_interruptible bash "$ROOT/deploy/dgx/test/runtime-scripts.test.sh" &&
    run_interruptible bash "$ROOT/deploy/dgx/test/verify-release.test.sh"
}

run_physical_acceptance() {
  run_interruptible --capture-physical "$PHYSICAL_OUTPUT" \
    "$ROOT/deploy/dgx/accept-private-inference-release.sh"
  local acceptance_status=$?
  (( acceptance_status == 0 )) || return "$acceptance_status"
  require_unique_declaration "$PHYSICAL_OUTPUT" 'physical_device_exercised=true' &&
    require_unique_declaration "$PHYSICAL_OUTPUT" 'app_attest_exercised=true' &&
    require_unique_declaration "$PHYSICAL_OUTPUT" 'private_inference_release_acceptance=passed'
}

check_source_integrity() {
  local current_head
  if ! current_head="$(git rev-parse --verify HEAD)"; then
    set_stage_status source-integrity failed
    [[ -n "$first_failed_stage" ]] || first_failed_stage=source-integrity
    automatic_failed=true
    printf 'verify-release: could not capture the final Git revision\n' >&2
  elif [[ "$current_head" != "$INITIAL_HEAD" ]]; then
    set_stage_status source-integrity failed
    [[ -n "$first_failed_stage" ]] || first_failed_stage=source-integrity
    automatic_failed=true
    printf 'source_integrity_head_changed=true\n' >&2
  elif ! git diff --no-ext-diff --binary HEAD -- . >"$FINAL_TRACKED_DIFF"; then
    set_stage_status source-integrity failed
    [[ -n "$first_failed_stage" ]] || first_failed_stage=source-integrity
    automatic_failed=true
    printf 'verify-release: could not capture the final tracked source diff\n' >&2
  elif cmp -s "$INITIAL_TRACKED_DIFF" "$FINAL_TRACKED_DIFF"; then
    set_stage_status source-integrity passed
  else
    set_stage_status source-integrity failed
    [[ -n "$first_failed_stage" ]] || first_failed_stage=source-integrity
    automatic_failed=true
    while IFS= read -r changed_path; do
      [[ -n "$changed_path" ]] &&
        printf 'source_integrity_changed_path=%s\n' "$changed_path" >&2
    done < <(git diff --name-only HEAD -- .)
  fi
}

first_failed_stage=''
automatic_failed=false
if preflight; then
  set_stage_status preflight passed
else
  set_stage_status preflight failed
  first_failed_stage=preflight
  automatic_failed=true
fi

attempt_stage() {
  local stage="$1"
  shift
  if [[ "$automatic_failed" == true ]]; then
    return 0
  fi
  if ! run_stage "$stage" "$@"; then
    automatic_failed=true
    first_failed_stage="$stage"
  fi
}

attempt_stage deployment-contracts run_deployment_contracts
attempt_stage project-generation xcodegen generate
attempt_stage gateway-unit npm --prefix "$ROOT/FondGateway" test
attempt_stage gateway-integration npm --prefix "$ROOT/FondGateway" run test:integration
attempt_stage gateway-typecheck npm --prefix "$ROOT/FondGateway" run typecheck
attempt_stage gateway-build npm --prefix "$ROOT/FondGateway" run build
attempt_stage swiftlint swiftlint lint --strict --quiet \
  "$ROOT/Fond/Features/Capture/MealCaptureLifecycle.swift" \
  "$ROOT/Fond/Capture/CameraPicker.swift" \
  "$ROOT/Fond/Database/AppDatabase.swift" \
  "$ROOT/Fond/App/FondApp.swift" \
  "$ROOT/Fond/Features/Capture/MealEditorViewModel.swift" \
  "$ROOT/Fond/Features/Capture/ManualMealEditor.swift"
attempt_stage swift-unit run_swift_unit_tests
attempt_stage release-simulator-build build_release_simulator
attempt_stage release-binary verify_release_simulator_binary
attempt_stage deterministic-ui run_deterministic_ui
attempt_stage live-dgx-canary run_live_canary

check_source_integrity

physical_device_exercised=false
app_attest_exercised=false
physical_started=false
if [[ "$automatic_failed" == false && "$physical_requested" == true ]]; then
  physical_started=true
  if ! run_stage physical-acceptance run_physical_acceptance; then
    [[ -n "$first_failed_stage" ]] || first_failed_stage=physical-acceptance
    automatic_failed=true
  fi
  if require_unique_declaration "$PHYSICAL_OUTPUT" 'physical_device_exercised=true'; then
    physical_device_exercised=true
  fi
  if require_unique_declaration "$PHYSICAL_OUTPUT" 'app_attest_exercised=true'; then
    app_attest_exercised=true
  fi
fi
if [[ "$physical_started" == true ]]; then
  check_source_integrity
fi

if [[ "$automatic_failed" == true ]]; then
  printf 'release_gate=failed\n'
else
  printf 'release_gate=passed\n'
fi
for (( index = 0; index < ${#STAGES[@]}; index += 1 )); do
  printf 'stage.%s=%s\n' "${STAGES[$index]}" "${STAGE_STATUSES[$index]}"
done
[[ -z "$first_failed_stage" ]] || printf 'first_failed_stage=%s\n' "$first_failed_stage"
printf 'physical_device_exercised=%s\n' "$physical_device_exercised"
printf 'app_attest_exercised=%s\n' "$app_attest_exercised"
printf 'healthkit_exercised=false\n'
printf 'camera_exercised=false\n'
if [[ "$automatic_failed" == false &&
  "$physical_device_exercised" == true &&
  "$app_attest_exercised" == true ]]; then
  printf 'release_eligible=true\n'
else
  printf 'release_eligible=false\n'
fi

[[ "$automatic_failed" == false ]]
