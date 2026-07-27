#!/usr/bin/env bash
set -euo pipefail
unset FOND_SIMULATOR_ID

readonly ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../../.." && pwd)"
readonly TEST_ROOT="$(mktemp -d)"
trap 'rm -rf "$TEST_ROOT"' EXIT

fail() {
  printf 'verify-release contract: %s\n' "$1" >&2
  exit 1
}

make_repo() {
  local repo="$1"
  mkdir -p \
    "$repo/bin" \
    "$repo/deploy/dgx/test" \
    "$repo/FondGateway/dist" \
    "$repo/Fond.xcodeproj" \
    "$repo/Fond"
  cp "$ROOT/verify-release.sh" "$repo/verify-release.sh"
  printf '{}\n' > "$repo/deploy/dgx/canary-expectations.json"
  printf 'export const trusted = true;\n' >"$repo/FondGateway/dist/canaryValidator.js"
  printf 'tracked baseline\n' > "$repo/tracked.txt"

  cat > "$repo/bin/release-command-stub" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
name="${0##*/}"
call="$name $*"
printf '%s\n' "$call" >> "$FOND_RELEASE_TEST_CALLS"
stage=''
case "$name" in
  npm)
    case "$call" in
      *' test:integration'*) stage='gateway-integration' ;;
      *' run typecheck'*) stage='gateway-typecheck' ;;
      *' run build'*) stage='gateway-build' ;;
      *' test'*) stage='gateway-unit' ;;
    esac
    ;;
  xcodegen) stage='project-generation' ;;
  swiftlint) stage='swiftlint' ;;
  xcodebuild)
    case "$call" in
      *'-only-testing:FondUITests/DeterministicJourneyUITests'*) stage='deterministic-ui' ;;
      *'-only-testing:FondTests'*) stage='swift-unit' ;;
      *'-configuration Release'*' build'*) stage='release-simulator-build' ;;
    esac
    ;;
  xcrun)
    if [[ "$*" == 'simctl list devices available --json' ]]; then
      if [[ "${FOND_NO_SIMULATORS:-0}" == 1 ]]; then
        printf '%s\n' '{"devices":{}}'
      else
        printf '%s\n' '{"devices":{"com.apple.CoreSimulator.SimRuntime.iOS-26-5":[{"name":"Fond Release Gate","udid":"SIMULATOR-UUID","state":"Shutdown","isAvailable":true,"deviceTypeIdentifier":"com.apple.CoreSimulator.SimDeviceType.iPhone-17-Pro"}]}}'
      fi
    fi
    ;;
  ssh)
    cat >"$FOND_CANARY_STREAM"
    if [[ "$*" == *'--preflight'* ]]; then
      stage='fixture-preflight'
      if [[ "${FOND_FIXTURE_PREFLIGHT_FAIL:-0}" != 0 ]]; then
        printf 'smoke-test: missing sanitized JPEG at the configured canary fixture path\n' >&2
        exit 42
      fi
      printf 'canary_fixture_preflight=passed\n'
    else
      stage='live-dgx-canary'
      if [[ "${FOND_FAIL_STAGE:-}" != "$stage" ]]; then
        case "${FOND_CANARY_MODE:-success}" in
          success)
            cat <<'OUTPUT'
canary_schema_version=3
canary_model_provenance=valid
canary_item_count=3
canary_total_calories=640
canary_total_protein_grams=42
canary_total_carbohydrate_grams=68
canary_total_fat_grams=22
canary_elapsed_milliseconds=1200
vllm_model_compatibility=passed
gateway_http_exercised=false
app_attest_exercised=false
release_eligible=false
OUTPUT
            ;;
          malformed)
            printf 'RAW-CANARY-RESPONSE-MUST-NOT-LEAK\n'
            printf 'vllm_model_compatibility=passed-but-unverified\n'
            ;;
          duplicate)
            printf 'vllm_model_compatibility=passed\n'
            printf 'vllm_model_compatibility=passed\n'
            printf 'gateway_http_exercised=false\n'
            printf 'app_attest_exercised=false\n'
            printf 'release_eligible=false\n'
            ;;
        esac
      fi
    fi
    ;;
esac
if [[ -n "$stage" && "${FOND_MUTATE_STAGE:-}" == "$stage" ]]; then
  printf 'mutation\n' >> "$FOND_RELEASE_TEST_REPO/tracked.txt"
fi
if [[ -n "$stage" && "${FOND_MOVE_HEAD_STAGE:-}" == "$stage" ]]; then
  git -C "$FOND_RELEASE_TEST_REPO" commit --allow-empty -qm moved-head
fi
if [[ -n "$stage" && "${FOND_BLOCK_STAGE:-}" == "$stage" ]]; then
  printf '%s\n' "$$" >"$FOND_RELEASE_TEST_REPO/blocked-child.pid"
  if [[ "${FOND_ORPHAN_TERM_STAGE:-}" == "$stage" ]]; then
    sh -c 'trap "" TERM; printf "%s\n" "$$" >"$FOND_RELEASE_TEST_REPO/blocked-descendant.pid"; while :; do sleep 1; done' &
    trap 'printf "terminated\n" >"$FOND_RELEASE_TEST_REPO/blocked-child-terminated"; exit 143' TERM
  elif [[ "${FOND_IGNORE_TERM_STAGE:-}" == "$stage" ]]; then
    trap '' TERM
  else
    trap 'printf "terminated\n" >"$FOND_RELEASE_TEST_REPO/blocked-child-terminated"; exit 143' TERM
  fi
  while :; do
    sleep 1
  done
fi
if [[ -n "$stage" && "${FOND_FAIL_STAGE:-}" == "$stage" ]]; then
  printf 'controlled failure for %s\n' "$stage" >&2
  exit 42
fi
STUB
  chmod +x "$repo/bin/release-command-stub"
  local command
  for command in npm swiftlint xcodebuild xcodegen xcrun ssh; do
    ln -s release-command-stub "$repo/bin/$command"
  done

  cat > "$repo/deploy/dgx/verify-private-inference-deployment.sh" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
printf 'preflight-deployment\n' >> "$FOND_RELEASE_TEST_CALLS"
[[ "${FOND_FAIL_STAGE:-}" != preflight ]] || exit 42
if [[ "${FOND_DEPLOYMENT_EVIDENCE_MODE:-complete}" == incomplete ]]; then
  printf '%s\n' '{"gatewayHealth":"ready"}'
else
  printf '%s\n' '{"gatewayImageId":"sha256:gateway","vllmImageId":"sha256:vllm","gatewayHealth":"ready","listeners":["127.0.0.1:8000","127.0.0.1:8787"],"modelManifestSHA256":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","modelSnapshotContract":"valid","tailscaleFunnel":false,"tailscaleServeProxy":"http://127.0.0.1:8787"}'
fi
STUB
  cat > "$repo/deploy/dgx/test/runtime-scripts.test.sh" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
printf 'deployment-contracts\n' >> "$FOND_RELEASE_TEST_CALLS"
[[ "${FOND_FAIL_STAGE:-}" != deployment-contracts ]] || exit 42
STUB
  cat > "$repo/deploy/dgx/test/verify-release.test.sh" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
printf 'release-gate-contracts\n' >> "$FOND_RELEASE_TEST_CALLS"
STUB
  cat > "$repo/deploy/dgx/verify-release-binary.sh" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
printf 'release-binary\n' >> "$FOND_RELEASE_TEST_CALLS"
[[ "${FOND_FAIL_STAGE:-}" != release-binary ]] || exit 42
printf 'release_binary_sha256=%064d\n' 0
printf 'release_binary_verification=passed\n'
STUB
  cat > "$repo/deploy/dgx/spike-runtime.sh" <<'STUB'
#!/usr/bin/env bash
exit 0
STUB
  cat > "$repo/deploy/dgx/accept-private-inference-release.sh" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
printf 'physical-acceptance\n' >> "$FOND_RELEASE_TEST_CALLS"
if [[ "${FOND_FAIL_STAGE:-}" == physical-acceptance &&
  "${FOND_PHYSICAL_FAILURE_AFTER_MARKERS:-0}" != 1 ]]; then
  exit 42
fi
printf 'physical_device_exercised=true\n'
printf 'app_attest_exercised=true\n'
if [[ "${FOND_FAIL_STAGE:-}" == physical-acceptance ]]; then
  exit 42
fi
if [[ "${FOND_MUTATE_STAGE:-}" == physical-acceptance ]]; then
  printf 'mutation\n' >> "$FOND_RELEASE_TEST_REPO/tracked.txt"
fi
[[ "${FOND_PHYSICAL_OMIT_PASS:-0}" == 1 ]] || \
  printf 'private_inference_release_acceptance=passed\n'
STUB
  chmod +x "$repo/deploy/dgx/"*.sh "$repo/deploy/dgx/test/"*.sh

  git -C "$repo" init -q
  git -C "$repo" config user.email test@example.com
  git -C "$repo" config user.name 'Release Gate Test'
  git -C "$repo" add .
  git -C "$repo" commit -qm baseline
}


run_gate_without_slash() {
  local repo="$1"
  local calls="$repo/calls.log"
  : >"$calls"
  (
    cd "$repo"
    PATH="$repo/bin:$PATH" \
    FOND_RELEASE_TEST_CALLS="$calls" \
    FOND_RELEASE_TEST_REPO="$repo" \
    FOND_CANARY_STREAM="$repo/canary-stream.tar" \
    FOND_DGX_SSH_TARGET='test@spark-27d2.local' \
    FOND_DGX_REPO_ROOT='fond-inference/source/deploy/dgx' \
      bash verify-release.sh </dev/null 2>&1
  )
}
run_gate() {
  local repo="$1"
  shift
  local calls="$repo/calls.log"
  : > "$calls"
  PATH="$repo/bin:$PATH" \
  FOND_RELEASE_TEST_CALLS="$calls" \
  FOND_RELEASE_TEST_REPO="$repo" \
  FOND_CANARY_STREAM="$repo/canary-stream.tar" \
  FOND_DGX_SSH_TARGET='test@spark-27d2.local' \
  FOND_DGX_REPO_ROOT='fond-inference/source/deploy/dgx' \
    "$repo/verify-release.sh" "$@" </dev/null 2>&1
}

assert_stage_status() {
  local output="$1"
  local stage="$2"
  local status="$3"
  [[ "$output" == *"stage.$stage=$status"* ]] || \
    fail "expected stage.$stage=$status"
}

readonly AUTOMATIC_STAGES=(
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
)

pass_repo="$TEST_ROOT/pass"
make_repo "$pass_repo"
pass_output="$(FOND_SIMULATOR_ID='SIMULATOR-UUID' run_gate "$pass_repo")"
[[ "$pass_output" == *'release_gate=passed'* ]] || fail 'default gate did not pass'
[[ "$pass_output" == *'physical_device_exercised=false'* ]] || fail 'default gate overstated physical coverage'
[[ "$pass_output" == *'app_attest_exercised=false'* ]] || fail 'default gate overstated App Attest coverage'
for stage in "${AUTOMATIC_STAGES[@]}"; do
  assert_stage_status "$pass_output" "$stage" passed
done

no_slash_repo="$TEST_ROOT/no-slash"
make_repo "$no_slash_repo"
no_slash_output="$(run_gate_without_slash "$no_slash_repo")"
[[ "$no_slash_output" == *'release_gate=passed'* ]] || \
  fail 'gate invoked without a slash did not resolve the repository root'

invalid_arguments_repo="$TEST_ROOT/invalid-arguments"
make_repo "$invalid_arguments_repo"
set +e
invalid_arguments_output="$(run_gate "$invalid_arguments_repo" --physical extra)"
invalid_arguments_status=$?
set -e
(( invalid_arguments_status != 0 )) || fail 'extra physical arguments returned zero'
[[ "$invalid_arguments_output" == *'usage: ./verify-release.sh [--physical]'* ]] || \
  fail 'extra physical arguments did not report usage'
[[ ! -s "$invalid_arguments_repo/calls.log" ]] || \
  fail 'invalid arguments started release-gate commands'
assert_stage_status "$pass_output" physical-acceptance not-started
[[ "$pass_output" == *'canary_model_provenance=valid'* ]] || fail 'safe canary provenance evidence missing'
[[ "$pass_output" == *'canary_elapsed_milliseconds=1200'* ]] || fail 'safe canary timing evidence missing'

python3 - "$pass_repo/calls.log" <<'PYTHON'
from pathlib import Path
import sys

calls = Path(sys.argv[1]).read_text(encoding="utf-8").splitlines()
repo = Path(sys.argv[1]).parent
def is_streamed_canary(call, mode):
    return (
        call.startswith(
            "ssh -o BatchMode=yes -o ConnectTimeout=10 "
            "-o ServerAliveInterval=15 -o ServerAliveCountMax=2 "
            "test@spark-27d2.local "
        )
        and "tar -xf -" in call
        and "spike-runtime.sh" in call
        and ("--preflight" in call) is mode
    )
ordered = [
    ("simulator-list", lambda call: call == "xcrun simctl list devices available --json"),
    ("deployment-preflight", lambda call: call == "preflight-deployment"),
    ("fixture-preflight", lambda call: is_streamed_canary(call, True)),
    ("deployment-contracts", lambda call: call == "deployment-contracts"),
    ("release-gate-contracts", lambda call: call == "release-gate-contracts"),
    ("project-generation", lambda call: call == "xcodegen generate"),
    ("gateway-unit", lambda call: call == f"npm --prefix {repo / 'FondGateway'} test"),
    ("gateway-integration", lambda call: call == f"npm --prefix {repo / 'FondGateway'} run test:integration"),
    ("gateway-typecheck", lambda call: call == f"npm --prefix {repo / 'FondGateway'} run typecheck"),
    ("gateway-build", lambda call: call == f"npm --prefix {repo / 'FondGateway'} run build"),
    ("swiftlint", lambda call: call.startswith("swiftlint lint --strict --quiet ")),
    ("swift-unit", lambda call: call.startswith("xcodebuild ") and "-only-testing:FondTests" in call),
    (
        "release-production-build",
        lambda call: call.startswith("xcodebuild ")
        and "-configuration Release" in call
        and f"-derivedDataPath {repo / 'build/release-gate/DerivedData'}" in call
        and call.endswith(" build"),
    ),
    ("release-binary", lambda call: call == "release-binary"),
    (
        "deterministic-ui",
        lambda call: call.startswith("xcodebuild test ")
        and "-configuration Release" not in call
        and "-only-testing:FondUITests/DeterministicJourneyUITests" in call,
    ),
    ("deployment-recheck", lambda call: call == "preflight-deployment"),
    ("live-canary", lambda call: is_streamed_canary(call, False)),
]
cursor = -1
for label, predicate in ordered:
    matches = [index for index, call in enumerate(calls) if index > cursor and predicate(call)]
    assert matches, (label, calls)
    cursor = matches[0]
assert calls.count("preflight-deployment") == 2, calls
assert "physical-acceptance" not in calls
assert not any("devicectl" in call for call in calls)
PYTHON
tar -tf "$pass_repo/canary-stream.tar" | sort >"$pass_repo/canary-stream-files"
canary_stream_files="$(cat "$pass_repo/canary-stream-files")"
[[ "$canary_stream_files" == $'canary-expectations.json\ncanaryValidator.js\nspike-runtime.sh' ]] || \
  fail "gate did not stream the trusted canary runtime, validator, and manifest: $canary_stream_files"

python3 - "$pass_repo" <<'PYTHON'
import os
from pathlib import Path
import subprocess
import sys

repo = Path(sys.argv[1])
calls = repo / "open-stdin-calls.log"
calls.write_text("", encoding="utf-8")
environment = os.environ.copy()
environment.update({
    "PATH": f"{repo / 'bin'}:{environment['PATH']}",
    "FOND_RELEASE_TEST_CALLS": str(calls),
    "FOND_RELEASE_TEST_REPO": str(repo),
    "FOND_CANARY_STREAM": str(repo / "open-stdin-canary-stream.tar"),
    "FOND_DGX_SSH_TARGET": "test@spark-27d2.local",
    "FOND_DGX_REPO_ROOT": "fond-inference/source/deploy/dgx",
})
read_fd, write_fd = os.pipe()
process = subprocess.Popen(
    [str(repo / "verify-release.sh")],
    stdin=read_fd,
    stdout=subprocess.PIPE,
    stderr=subprocess.STDOUT,
    text=True,
    env=environment,
)
os.close(read_fd)
try:
    status = process.wait(timeout=10)
except subprocess.TimeoutExpired:
    process.kill()
    process.wait()
    raise SystemExit("default gate blocked waiting for stdin")
finally:
    os.close(write_fd)
output = process.stdout.read() if process.stdout is not None else ""
if status != 0:
    raise SystemExit(f"open-stdin gate failed unexpectedly: {output}")
PYTHON
signal_repo="$TEST_ROOT/signal-forwarding"
make_repo "$signal_repo"
signal_escalation_repo="$TEST_ROOT/signal-escalation"
make_repo "$signal_escalation_repo"
signal_descendant_repo="$TEST_ROOT/signal-descendant"
make_repo "$signal_descendant_repo"
python3 - "$signal_repo" "$signal_escalation_repo" "$signal_descendant_repo" <<'PYTHON'
import os
from pathlib import Path
import signal
import subprocess
import sys
import time


def process_exists(pid: int) -> bool:
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    return True


def exercise_cancellation(repo: Path, mode: str) -> None:
    environment = os.environ.copy()
    environment.update({
        "PATH": f"{repo / 'bin'}:{environment['PATH']}",
        "FOND_RELEASE_TEST_CALLS": str(repo / "calls.log"),
        "FOND_RELEASE_TEST_REPO": str(repo),
        "FOND_CANARY_STREAM": str(repo / "signal-canary-stream.tar"),
        "FOND_DGX_SSH_TARGET": "test@spark-27d2.local",
        "FOND_DGX_REPO_ROOT": "fond-inference/source/deploy/dgx",
        "FOND_BLOCK_STAGE": "gateway-unit",
    })
    if mode == "ignored":
        environment["FOND_IGNORE_TERM_STAGE"] = "gateway-unit"
    elif mode == "descendant":
        environment["FOND_ORPHAN_TERM_STAGE"] = "gateway-unit"
    process = subprocess.Popen(
        [str(repo / "verify-release.sh")],
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        env=environment,
        start_new_session=True,
    )
    child_pid_file = repo / "blocked-child.pid"
    descendant_pid_file = repo / "blocked-descendant.pid"
    child_pid = None
    descendant_pid = None
    try:
        deadline = time.monotonic() + 10
        required_pid_files = [child_pid_file]
        if mode == "descendant":
            required_pid_files.append(descendant_pid_file)
        while time.monotonic() < deadline and not all(
            path.exists() for path in required_pid_files
        ):
            if process.poll() is not None:
                raise SystemExit("gate exited before entering the blocking stage")
            time.sleep(0.05)
        if not all(path.exists() for path in required_pid_files):
            raise SystemExit("gate never entered the complete blocking process tree")
        child_pid = int(child_pid_file.read_text(encoding="utf-8"))
        if mode == "descendant":
            descendant_pid = int(descendant_pid_file.read_text(encoding="utf-8"))
        process.terminate()
        try:
            status = process.wait(timeout=6)
        except subprocess.TimeoutExpired as error:
            raise SystemExit(
                f"gate did not stop the active {mode} process tree"
            ) from error
        if status == 0:
            raise SystemExit("cancelled gate returned zero")
        termination_marker = repo / "blocked-child-terminated"
        if mode != "ignored" and not termination_marker.exists():
            raise SystemExit("gate did not forward TERM to the active stage")
        if mode == "ignored" and termination_marker.exists():
            raise SystemExit("TERM-ignoring stage unexpectedly ran its TERM trap")
        if process_exists(child_pid):
            raise SystemExit("active stage survived gate cancellation")
        if descendant_pid is not None and process_exists(descendant_pid):
            raise SystemExit("active stage descendant survived gate cancellation")
    finally:
        if process.poll() is None:
            os.killpg(process.pid, signal.SIGKILL)
            process.wait()
        for pid in (child_pid, descendant_pid):
            if pid is not None and process_exists(pid):
                os.kill(pid, signal.SIGKILL)


exercise_cancellation(Path(sys.argv[1]), mode="handled")
exercise_cancellation(Path(sys.argv[2]), mode="ignored")
exercise_cancellation(Path(sys.argv[3]), mode="descendant")
PYTHON

for failed_stage in \
  deployment-contracts project-generation gateway-unit gateway-integration \
  gateway-typecheck gateway-build swiftlint swift-unit release-simulator-build \
  release-binary deterministic-ui live-dgx-canary; do
  repo="$TEST_ROOT/fail-$failed_stage"
  make_repo "$repo"
  set +e
  output="$(FOND_FAIL_STAGE="$failed_stage" run_gate "$repo")"
  status=$?
  set -e
  (( status != 0 )) || fail "$failed_stage failure returned zero"
  [[ "$output" == *"first_failed_stage=$failed_stage"* ]] || fail "$failed_stage was not named first"
  assert_stage_status "$output" "$failed_stage" failed
  [[ "$output" == *"stage_command.$failed_stage="* ]] || \
    fail "$failed_stage failure omitted command context"
  seen_failure=false
  for stage in "${AUTOMATIC_STAGES[@]}"; do
    if [[ "$stage" == "$failed_stage" ]]; then
      seen_failure=true
    elif [[ "$stage" == source-integrity ]]; then
      assert_stage_status "$output" "$stage" passed
    elif [[ "$seen_failure" == true ]]; then
      assert_stage_status "$output" "$stage" not-started
    fi
  done
  assert_stage_status "$output" physical-acceptance not-started
  if grep -Fq 'physical-acceptance' "$repo/calls.log"; then
    fail "physical acceptance ran after $failed_stage failed"
  fi
done

for canary_mode in malformed duplicate; do
  repo="$TEST_ROOT/canary-$canary_mode"
  make_repo "$repo"
  set +e
  output="$(FOND_CANARY_MODE="$canary_mode" run_gate "$repo")"
  status=$?
  set -e
  (( status != 0 )) || fail "$canary_mode canary markers returned zero"
  assert_stage_status "$output" live-dgx-canary failed
  [[ "$output" == *'first_failed_stage=live-dgx-canary'* ]] || \
    fail "$canary_mode canary markers did not name the canary stage"
  [[ "$output" != *'RAW-CANARY-RESPONSE-MUST-NOT-LEAK'* ]] || \
    fail "$canary_mode raw canary output leaked"
done

for rejection in missing-bootstrap missing-command missing-target public-target option-target \
  invalid-repo-root invalid-simulator no-simulator missing-fixture \
  incomplete-evidence deployment-unavailable; do
  repo="$TEST_ROOT/preflight-$rejection"
  make_repo "$repo"
  : > "$repo/calls.log"
  set +e
  case "$rejection" in
    missing-bootstrap)
      mkdir -p "$repo/bootstrap-bin"
      ln -s "$(command -v bash)" "$repo/bootstrap-bin/bash"
      ln -s "$(command -v mktemp)" "$repo/bootstrap-bin/mktemp"
      ln -s "$(command -v rm)" "$repo/bootstrap-bin/rm"
      output="$(
        PATH="$repo/bootstrap-bin" \
        FOND_DGX_SSH_TARGET='test@spark-27d2.local' \
          "$repo/verify-release.sh" </dev/null 2>&1
      )"
      ;;
    missing-command)
      rm "$repo/bin/swiftlint"
      output="$(PATH='/usr/bin:/bin' run_gate "$repo")"
      ;;
    missing-target)
      output="$(
        PATH="$repo/bin:$PATH" \
        FOND_RELEASE_TEST_CALLS="$repo/calls.log" \
        FOND_RELEASE_TEST_REPO="$repo" \
          "$repo/verify-release.sh" </dev/null 2>&1
      )"
      ;;
    public-target)
      output="$(
        PATH="$repo/bin:$PATH" \
        FOND_RELEASE_TEST_CALLS="$repo/calls.log" \
        FOND_RELEASE_TEST_REPO="$repo" \
        FOND_DGX_SSH_TARGET='public.example.com' \
          "$repo/verify-release.sh" </dev/null 2>&1
      )"
      ;;
    option-target)
      output="$(
        PATH="$repo/bin:$PATH" \
        FOND_RELEASE_TEST_CALLS="$repo/calls.log" \
        FOND_RELEASE_TEST_REPO="$repo" \
        FOND_DGX_SSH_TARGET='-Fgate@spark-27d2.local' \
          "$repo/verify-release.sh" </dev/null 2>&1
      )"
      ;;
    invalid-repo-root)
      output="$(
        PATH="$repo/bin:$PATH" \
        FOND_RELEASE_TEST_CALLS="$repo/calls.log" \
        FOND_RELEASE_TEST_REPO="$repo" \
        FOND_DGX_SSH_TARGET='test@spark-27d2.local' \
        FOND_DGX_REPO_ROOT='repo; printf injected' \
          "$repo/verify-release.sh" </dev/null 2>&1
      )"
      ;;
    invalid-simulator)
      output="$(FOND_SIMULATOR_ID='MISSING-SIMULATOR' run_gate "$repo")"
      ;;
    no-simulator)
      output="$(FOND_NO_SIMULATORS=1 run_gate "$repo")"
      ;;
    incomplete-evidence)
      output="$(FOND_DEPLOYMENT_EVIDENCE_MODE=incomplete run_gate "$repo")"
      ;;
    missing-fixture)
      output="$(FOND_FIXTURE_PREFLIGHT_FAIL=1 run_gate "$repo")"
      ;;
    deployment-unavailable)
      output="$(FOND_FAIL_STAGE=preflight run_gate "$repo")"
      ;;
  esac
  status=$?
  set -e
  (( status != 0 )) || fail "$rejection preflight rejection returned zero"
  assert_stage_status "$output" preflight failed
  [[ "$output" == *'first_failed_stage=preflight'* ]] || fail "$rejection did not name preflight"
  if [[ "$rejection" == missing-fixture ]]; then
    [[ "$output" == *'smoke-test: missing sanitized JPEG at the configured canary fixture path'* ]] || \
      fail 'fixture preflight hid its actionable setup failure'
  fi
  for stage in "${AUTOMATIC_STAGES[@]:1}"; do
    if [[ "$stage" == source-integrity && "$rejection" != missing-bootstrap ]]; then
      assert_stage_status "$output" "$stage" passed
    else
      assert_stage_status "$output" "$stage" not-started
    fi
  done
  if grep -Eq 'deployment-contracts|xcodegen |npm |swiftlint |xcodebuild |release-binary|physical-acceptance' "$repo/calls.log"; then
    fail "$rejection started an expensive stage"
  fi
done

physical_repo="$TEST_ROOT/physical"
make_repo "$physical_repo"
physical_output="$(run_gate "$physical_repo" --physical)"
assert_stage_status "$physical_output" physical-acceptance passed
[[ "$physical_output" == *'physical_device_exercised=true'* ]] || fail 'physical pass marker missing'
[[ "$physical_output" == *'app_attest_exercised=true'* ]] || fail 'App Attest pass marker missing'
[[ "$(grep -Fxc 'physical_device_exercised=true' <<<"$physical_output")" == 1 ]] || \
  fail 'physical device evidence was not canonical'
[[ "$(grep -Fxc 'app_attest_exercised=true' <<<"$physical_output")" == 1 ]] || \
  fail 'App Attest evidence was not canonical'
[[ "$(grep -Fc 'physical-acceptance' "$physical_repo/calls.log")" == 1 ]] || fail 'physical acceptance did not run exactly once'

physical_failure_repo="$TEST_ROOT/physical-failure"
make_repo "$physical_failure_repo"
set +e
physical_failure_output="$(
  FOND_FAIL_STAGE=physical-acceptance run_gate "$physical_failure_repo" --physical
)"
physical_failure_status=$?
set -e
(( physical_failure_status != 0 )) || fail 'physical acceptance failure returned zero'
assert_stage_status "$physical_failure_output" physical-acceptance failed
[[ "$physical_failure_output" == *'first_failed_stage=physical-acceptance'* ]] || \
  fail 'physical acceptance failure was not named'
[[ "$(grep -Fc 'physical-acceptance' "$physical_failure_repo/calls.log")" == 1 ]] || \
  fail 'failing physical acceptance did not run exactly once'

physical_late_failure_repo="$TEST_ROOT/physical-late-failure"
make_repo "$physical_late_failure_repo"
set +e
physical_late_failure_output="$(
  FOND_FAIL_STAGE=physical-acceptance \
  FOND_PHYSICAL_FAILURE_AFTER_MARKERS=1 \
    run_gate "$physical_late_failure_repo" --physical
)"
physical_late_failure_status=$?
set -e
(( physical_late_failure_status != 0 )) || fail 'late physical failure returned zero'
[[ "$physical_late_failure_output" == *'physical_device_exercised=true'* ]] || \
  fail 'late physical failure hid device exercise'
[[ "$physical_late_failure_output" == *'app_attest_exercised=true'* ]] || \
  fail 'late physical failure hid App Attest exercise'
[[ "$physical_late_failure_output" != *'physical_device_exercised=false'* ]] || \
  fail 'late physical failure contradicted device exercise'
[[ "$physical_late_failure_output" != *'app_attest_exercised=false'* ]] || \
  fail 'late physical failure contradicted App Attest exercise'
[[ "$(grep -Fxc 'physical_device_exercised=true' <<<"$physical_late_failure_output")" == 1 ]] || \
  fail 'late failure duplicated physical device evidence'
[[ "$(grep -Fxc 'app_attest_exercised=true' <<<"$physical_late_failure_output")" == 1 ]] || \
  fail 'late failure duplicated App Attest evidence'
[[ "$physical_late_failure_output" == *'release_eligible=false'* ]] || \
  fail 'late physical failure remained release eligible'

physical_missing_marker_repo="$TEST_ROOT/physical-missing-marker"
make_repo "$physical_missing_marker_repo"
set +e
physical_missing_marker_output="$(
  FOND_PHYSICAL_OMIT_PASS=1 run_gate "$physical_missing_marker_repo" --physical
)"
physical_missing_marker_status=$?
set -e
(( physical_missing_marker_status != 0 )) || \
  fail 'physical acceptance passed without its completion marker'
assert_stage_status "$physical_missing_marker_output" physical-acceptance failed

physical_red_repo="$TEST_ROOT/physical-red"
make_repo "$physical_red_repo"
set +e
physical_red_output="$(FOND_FAIL_STAGE=gateway-unit run_gate "$physical_red_repo" --physical)"
physical_red_status=$?
set -e
(( physical_red_status != 0 )) || fail 'red physical mode returned zero'
assert_stage_status "$physical_red_output" physical-acceptance not-started
if grep -Fq 'physical-acceptance' "$physical_red_repo/calls.log"; then
  fail 'physical acceptance ran after an automatic failure'
fi

preexisting_repo="$TEST_ROOT/preexisting-diff"
make_repo "$preexisting_repo"
printf 'preexisting developer change\n' >> "$preexisting_repo/tracked.txt"
preexisting_output="$(run_gate "$preexisting_repo")"
assert_stage_status "$preexisting_output" source-integrity passed

mutation_repo="$TEST_ROOT/source-mutation"
make_repo "$mutation_repo"
set +e
mutation_output="$(FOND_MUTATE_STAGE=gateway-build run_gate "$mutation_repo")"
mutation_status=$?
set -e
(( mutation_status != 0 )) || fail 'tracked source mutation returned zero'
assert_stage_status "$mutation_output" gateway-build passed
assert_stage_status "$mutation_output" source-integrity failed
[[ "$mutation_output" == *'first_failed_stage=source-integrity'* ]] || fail 'source integrity was not named'
[[ "$mutation_output" == *'tracked.txt'* ]] || fail 'mutated tracked path was not named'

head_move_repo="$TEST_ROOT/head-move"
make_repo "$head_move_repo"
set +e
head_move_output="$(FOND_MOVE_HEAD_STAGE=gateway-build run_gate "$head_move_repo")"
head_move_status=$?
set -e
(( head_move_status != 0 )) || fail 'HEAD movement returned zero'
assert_stage_status "$head_move_output" gateway-build passed
assert_stage_status "$head_move_output" source-integrity failed
[[ "$head_move_output" == *'source_integrity_head_changed=true'* ]] || \
  fail 'HEAD movement was not named'

physical_mutation_repo="$TEST_ROOT/physical-source-mutation"
make_repo "$physical_mutation_repo"
set +e
physical_mutation_output="$(
  FOND_MUTATE_STAGE=physical-acceptance run_gate "$physical_mutation_repo" --physical
)"
physical_mutation_status=$?
set -e
(( physical_mutation_status != 0 )) || fail 'physical tracked mutation returned zero'
assert_stage_status "$physical_mutation_output" physical-acceptance passed
assert_stage_status "$physical_mutation_output" source-integrity failed
[[ "$physical_mutation_output" == *'tracked.txt'* ]] || \
  fail 'physical tracked mutation was not named'

failed_mutation_repo="$TEST_ROOT/failed-source-mutation"
make_repo "$failed_mutation_repo"
set +e
failed_mutation_output="$(
  FOND_FAIL_STAGE=gateway-build \
  FOND_MUTATE_STAGE=gateway-build \
    run_gate "$failed_mutation_repo"
)"
failed_mutation_status=$?
set -e
(( failed_mutation_status != 0 )) || fail 'failed run with a tracked mutation returned zero'
assert_stage_status "$failed_mutation_output" gateway-build failed
assert_stage_status "$failed_mutation_output" source-integrity failed
[[ "$failed_mutation_output" == *'first_failed_stage=gateway-build'* ]] || \
  fail 'failed mutating stage was not preserved as the first failure'
[[ "$failed_mutation_output" == *'tracked.txt'* ]] || \
  fail 'failed run did not name its tracked mutation'

printf 'verify_release_script_contract=passed\n'
