#!/usr/bin/env bash
set -euo pipefail

readonly SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
readonly REPO_ROOT="$(cd -- "$SCRIPT_DIR/../.." && pwd)"
readonly EXPECTED_ANALYZER_URL='https://spark-27d2.taild8ff28.ts.net'
readonly EXPECTED_ANALYZER_HOST='spark-27d2.taild8ff28.ts.net'
readonly EXPECTED_BUNDLE_ID='com.blockmengroup.fond'
readonly EXPECTED_TEAM_ID='KZ48KPF67V'
readonly EXPECTED_MODEL_REPOSITORY='nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4'
readonly EXPECTED_MODEL_REVISION='dc5f0b0bfddf8b6e0f5891475be9af05b80126fe'
readonly EXPECTED_MODEL_QUANTIZATION='nvfp4'
readonly DGX_SSH_TARGET="${FOND_DGX_SSH_TARGET:-}"
readonly DGX_REPO_ROOT="${FOND_DGX_REPO_ROOT:-fond-inference/source/deploy/dgx}"
readonly REQUESTED_DEVICE_ID="${FOND_IPHONE_DEVICE_ID:-}"
readonly EVIDENCE_DIR="$SCRIPT_DIR/evidence"

temporary_directory=''
acceptance_app_pid=''
acceptance_app_installed=false
acceptance_storage_purged=false

fail() {
  printf 'private-inference-acceptance: %s\n' "$1" >&2
  exit 1
}

require_command() {
  command -v "$1" >/dev/null 2>&1 || fail "missing required command: $1"
}

process_identifier_from_json() {
  python3 - "$1" <<'PYTHON'
import json
from pathlib import Path
import sys

document = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))

def process_identifier(value):
    if isinstance(value, dict):
        for key in ('processIdentifier', 'pid'):
            candidate = value.get(key)
            if isinstance(candidate, int) and candidate > 0:
                return candidate
        for child in value.values():
            candidate = process_identifier(child)
            if candidate is not None:
                return candidate
    elif isinstance(value, list):
        for child in value:
            candidate = process_identifier(child)
            if candidate is not None:
                return candidate
    return None

pid = process_identifier(document.get('result', document))
if pid is None:
    raise SystemExit('launched acceptance process identifier is unavailable')
print(pid)
PYTHON
}

purge_acceptance_storage() {
  [[ "$acceptance_app_installed" == true && "$acceptance_storage_purged" == false ]] || return 0
  if [[ -n "$acceptance_app_pid" ]]; then
    xcrun devicectl device process terminate \
      --quiet \
      --device "$CANONICAL_DEVICE_ID" \
      --pid "$acceptance_app_pid" >/dev/null 2>&1 || return 1
    acceptance_app_pid=''
  fi
  xcrun devicectl device process launch \
    --quiet \
    --json-output "$APP_LAUNCH_JSON" \
    --terminate-existing \
    --device "$CANONICAL_DEVICE_ID" \
    "$EXPECTED_BUNDLE_ID" \
    -- \
    -purge-verification-storage \
    -verification-storage-id \
    "$ACCEPTANCE_STORAGE_ID" || return 1
  acceptance_app_pid="$(process_identifier_from_json "$APP_LAUNCH_JSON")" || return 1
  sleep 1
  acceptance_storage_purged=true
  xcrun devicectl device process terminate \
    --quiet \
    --device "$CANONICAL_DEVICE_ID" \
    --pid "$acceptance_app_pid" >/dev/null 2>&1 || return 1
  acceptance_app_pid=''
}

cleanup() {
  if [[ "$acceptance_app_installed" == true && "$acceptance_storage_purged" == false ]]; then
    purge_acceptance_storage || \
      printf 'private-inference-acceptance: could not purge disposable acceptance storage\n' >&2
  fi
  if [[ -n "$acceptance_app_pid" && -n "${CANONICAL_DEVICE_ID:-}" ]] \
      && command -v xcrun >/dev/null 2>&1; then
    xcrun devicectl device process terminate \
      --quiet \
      --device "$CANONICAL_DEVICE_ID" \
      --pid "$acceptance_app_pid" >/dev/null 2>&1 || true
  fi
  if [[ -n "$temporary_directory" && -d "$temporary_directory" ]]; then
    rm -rf -- "$temporary_directory"
  fi
}
trap cleanup EXIT INT TERM

[[ -n "$DGX_SSH_TARGET" ]] || fail 'set FOND_DGX_SSH_TARGET to the private DGX SSH target'
[[ -n "$REQUESTED_DEVICE_ID" ]] || fail 'set FOND_IPHONE_DEVICE_ID to one connected physical iPhone'
[[ "$DGX_SSH_TARGET" != *$'\n'* && "$DGX_REPO_ROOT" != *$'\n'* ]] || \
  fail 'DGX SSH values must be single-line'

for command in awk cat chmod codesign date grep mkdir mktemp python3 rm shasum sleep ssh strings xcodebuild xcrun; do
  require_command "$command"
done
[[ -f "$SCRIPT_DIR/verify-model-snapshot.py" ]] || \
  fail 'trusted model verifier is missing from the Mac checkout'
[[ -f "$SCRIPT_DIR/model-snapshot-manifest.json" ]] || \
  fail 'trusted model manifest is missing from the Mac checkout'
readonly EXPECTED_MODEL_VERIFIER_SHA256="$(
  shasum -a 256 "$SCRIPT_DIR/verify-model-snapshot.py" | awk '{ print $1 }'
)"
readonly EXPECTED_MODEL_MANIFEST_SHA256="$(
  shasum -a 256 "$SCRIPT_DIR/model-snapshot-manifest.json" | awk '{ print $1 }'
)"

cd "$REPO_ROOT"
temporary_directory="$(mktemp -d -t fond-private-inference.XXXXXX)"
readonly DEVICES_JSON="$temporary_directory/devices.json"
readonly ENTITLEMENTS_PLIST="$temporary_directory/entitlements.plist"
readonly DERIVED_DATA="$temporary_directory/DerivedData"
readonly BINARY_STRINGS_FILE="$temporary_directory/release-binary.strings"
readonly REMOTE_PREFLIGHT_OUTPUT="$temporary_directory/remote-preflight.out"
readonly INITIAL_SNAPSHOT_FILE="$temporary_directory/initial-snapshot.json"
readonly BEFORE_SNAPSHOT_FILE="$temporary_directory/before-snapshot.json"
readonly CANDIDATE_SNAPSHOT_FILE="$temporary_directory/candidate-snapshot.json"
readonly APP_LAUNCH_JSON="$temporary_directory/app-launch.json"
readonly ACCEPTANCE_STORAGE_ID="private-inference-$(date -u +%Y%m%dT%H%M%SZ)-$$"


xcrun devicectl list devices --quiet --json-output "$DEVICES_JSON"
if ! canonical_device_id="$(
  python3 - "$DEVICES_JSON" "$REQUESTED_DEVICE_ID" 2>&1 <<'PYTHON'
import json
from pathlib import Path
import sys

document = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
requested = sys.argv[2]
matches = []
for device in document.get('result', {}).get('devices', []):
    hardware = device.get('hardwareProperties', {})
    candidates = {
        str(device.get('identifier', '')),
        str(hardware.get('udid', '')),
        str(hardware.get('serialNumber', '')),
    }
    if requested in candidates:
        matches.append(device)
if len(matches) != 1:
    raise SystemExit('requested device must resolve to exactly one connected CoreDevice')
device = matches[0]
hardware = device.get('hardwareProperties', {})
properties = device.get('deviceProperties', {})
connection = device.get('connectionProperties', {})
if (
    hardware.get('reality') != 'physical'
    or hardware.get('platform') != 'iOS'
    or not str(hardware.get('productType', '')).startswith('iPhone')
):
    raise SystemExit('release acceptance requires a physical iPhone')
if properties.get('developerModeStatus') != 'enabled':
    raise SystemExit('Developer Mode must be enabled on the physical iPhone')
if connection.get('pairingState') != 'paired':
    raise SystemExit('physical iPhone must be paired with this Mac')
udid = hardware.get('udid')
if not isinstance(udid, str) or not udid:
    raise SystemExit('physical iPhone UDID is unavailable')
print(udid)
PYTHON
)"; then
  fail "$canonical_device_id"
fi
readonly CANONICAL_DEVICE_ID="$canonical_device_id"

run_remote_preflight() {
  ssh -o BatchMode=yes -o ConnectTimeout=10 "$DGX_SSH_TARGET" \
    bash -s -- \
      "$DGX_REPO_ROOT" \
      "$EXPECTED_ANALYZER_HOST" \
      "$EXPECTED_MODEL_REPOSITORY" \
      "$EXPECTED_MODEL_REVISION" \
      "$EXPECTED_MODEL_QUANTIZATION" \
      "$EXPECTED_MODEL_VERIFIER_SHA256" \
      "$EXPECTED_MODEL_MANIFEST_SHA256" <<'REMOTE'
set -euo pipefail

repo_root="$1"
expected_hostname="$2"
expected_repository="$3"
expected_revision="$4"
expected_quantization="$5"
expected_verifier_sha256="$6"
expected_manifest_sha256="$7"
case "$repo_root" in
  /*) cd "$repo_root" ;;
  *) cd "$HOME/$repo_root" ;;
esac
[[ -f .env && -f compose.yaml && -f verify-model-snapshot.py \
    && -f model-snapshot-manifest.json ]] || {
  printf 'DGX repository is missing required deployment or verification files\n' >&2
  exit 1
}
actual_verifier_sha256="$(sha256sum verify-model-snapshot.py | awk '{ print $1 }')"
actual_manifest_sha256="$(sha256sum model-snapshot-manifest.json | awk '{ print $1 }')"
[[ "$actual_verifier_sha256" == "$expected_verifier_sha256" ]] || {
  printf 'DGX model verifier does not match the trusted Mac checkout\n' >&2
  exit 1
}
[[ "$actual_manifest_sha256" == "$expected_manifest_sha256" ]] || {
  printf 'DGX model manifest does not match the trusted Mac checkout\n' >&2
  exit 1
}

compose=(docker compose --env-file .env)
running_services="$("${compose[@]}" ps --services --status running | sort)"
[[ "$running_services" == $'gateway\nvllm' ]] || {
  printf 'gateway and vllm must be the only running Compose services\n' >&2
  exit 1
}

health="$(curl --silent --show-error --fail http://127.0.0.1:8787/health)"
ready="$(curl --silent --show-error --fail http://127.0.0.1:8787/ready)"
HEALTH="$health" READY="$ready" python3 - <<'PYTHON'
import json
import os

if json.loads(os.environ['HEALTH']) != {'status': 'ok'}:
    raise SystemExit('gateway liveness response is invalid')
if json.loads(os.environ['READY']) != {'status': 'ready'}:
    raise SystemExit('gateway readiness response is invalid')
PYTHON

listeners="$(ss -lntH)"
LISTENERS="$listeners" python3 - <<'PYTHON'
import os

addresses = []
for line in os.environ['LISTENERS'].splitlines():
    fields = line.split()
    if len(fields) >= 4:
        addresses.append(fields[3])
for port in ('8000', '8787'):
    expected = f'127.0.0.1:{port}'
    matches = [address for address in addresses if address.rsplit(':', 1)[-1] == port]
    if matches != [expected]:
        raise SystemExit(f'port {port} must have exactly one loopback listener, found {matches}')
PYTHON

serve_status="$(tailscale serve status --json)"
SERVE_STATUS="$serve_status" EXPECTED_HOSTNAME="$expected_hostname" python3 - <<'PYTHON'
import json
import os

status = json.loads(os.environ['SERVE_STATUS'])
expected_hostname = os.environ['EXPECTED_HOSTNAME']
expected_status = {
    'TCP': {'443': {'HTTPS': True}},
    'Web': {
        f'{expected_hostname}:443': {
            'Handlers': {
                '/': {'Proxy': 'http://127.0.0.1:8787'},
            },
        },
    },
}
if status != expected_status:
    raise SystemExit('Tailscale Serve must contain only the exact Release HTTPS proxy')
PYTHON

services_status="$(tailscale serve get-config --all)"
SERVICES_STATUS="$services_status" python3 - <<'PYTHON'
import json
import os

status = json.loads(os.environ['SERVICES_STATUS'])
if status != {'version': '0.0.1'}:
    raise SystemExit('additional Tailscale Services are configured')
PYTHON

gateway_environment="$("${compose[@]}" exec -T gateway env </dev/null)"
GATEWAY_ENVIRONMENT="$gateway_environment" \
EXPECTED_REPOSITORY="$expected_repository" \
EXPECTED_REVISION="$expected_revision" \
EXPECTED_QUANTIZATION="$expected_quantization" python3 - <<'PYTHON'
import os

environment = {}
for line in os.environ['GATEWAY_ENVIRONMENT'].splitlines():
    key, separator, value = line.partition('=')
    if separator:
        environment[key] = value
expected = {
    'FOND_APP_ATTEST_ENVIRONMENT': 'production',
    'FOND_APPLE_BUNDLE_ID': 'com.blockmengroup.fond',
    'FOND_MODEL_REPOSITORY': os.environ['EXPECTED_REPOSITORY'],
    'FOND_MODEL_REVISION': os.environ['EXPECTED_REVISION'],
    'FOND_MODEL_QUANTIZATION': os.environ['EXPECTED_QUANTIZATION'],
    'FOND_VLLM_BASE_URL': 'http://127.0.0.1:8000',
}
for key, value in expected.items():
    if environment.get(key) != value:
        raise SystemExit(f'gateway runtime {key} does not match the pinned Release value')
PYTHON

gateway_container="$("${compose[@]}" ps -q gateway)"
vllm_container="$("${compose[@]}" ps -q vllm)"
[[ -n "$gateway_container" && -n "$vllm_container" ]] || {
  printf 'running container identifiers are unavailable\n' >&2
  exit 1
}
gateway_image="$(docker inspect --format '{{.Image}}' "$gateway_container")"
vllm_image="$(docker inspect --format '{{.Image}}' "$vllm_container")"
expected_gateway_image="$(docker image inspect fond-gateway:local --format '{{.Id}}')"
expected_vllm_image="$(docker image inspect fond-vllm:0.20.0-nemotron-omni-audio --format '{{.Id}}')"
[[ "$gateway_image" == "$expected_gateway_image" ]] || {
  printf 'running gateway image does not match the approved local tag\n' >&2
  exit 1
}
[[ "$vllm_image" == "$expected_vllm_image" ]] || {
  printf 'running vLLM image does not match the approved local tag\n' >&2
  exit 1
}
vllm_mounts="$(docker inspect --format '{{json .Mounts}}' "$vllm_container")"
vllm_config="$(docker inspect --format '{{json .Config}}' "$vllm_container")"
model_directory="$(VLLM_MOUNTS="$vllm_mounts" VLLM_CONFIG="$vllm_config" \
  python3 - "$expected_repository" "$expected_revision" <<'PYTHON'
import json
import os
from pathlib import Path
import sys

mounts = json.loads(os.environ['VLLM_MOUNTS'])
configuration = json.loads(os.environ['VLLM_CONFIG'])
model_mounts = [
    mount for mount in mounts
    if (
        mount.get('Destination') == '/model'
        or str(mount.get('Destination', '')).startswith('/model/')
    )
]
if (
    len(model_mounts) != 1
    or model_mounts[0].get('Destination') != '/model'
    or model_mounts[0].get('Type') != 'bind'
    or model_mounts[0].get('RW') is not False
):
    raise SystemExit('vLLM must have one unshadowed read-only /model bind mount')
expected_entrypoint = ['vllm', 'serve']
expected_command = [
    '--model', '/model',
    '--served-model-name', 'fond-calorie-analyzer',
    '--host', '127.0.0.1',
    '--port', '8000',
    '--trust-remote-code',
    '--max-num-seqs', '1',
    '--max-model-len', '32768',
    '--gpu-memory-utilization', '0.70',
    '--limit-mm-per-prompt', '{"image":1}',
    '--reasoning-parser', 'nemotron_v3',
    '--disable-uvicorn-access-log',
    '--generation-config', 'vllm',
]
if configuration.get('Entrypoint') != expected_entrypoint:
    raise SystemExit('running vLLM entrypoint does not match')
if configuration.get('Cmd') != expected_command:
    raise SystemExit('running vLLM command does not match')
source = Path(model_mounts[0]['Source']).resolve()
expected_suffix = Path('models') / sys.argv[1] / sys.argv[2]
if not str(source).endswith(str(expected_suffix)):
    raise SystemExit('vLLM model mount does not point at the pinned repository revision')
print(source)
PYTHON
)" || exit 1
model_verification="$(python3 ./verify-model-snapshot.py \
  "$model_directory" \
  ./model-snapshot-manifest.json \
  "$expected_repository" \
  "$expected_revision")"
[[ "$model_verification" == 'model_snapshot_sha256_manifest=valid' ]] || {
  printf 'model snapshot verification did not report success\n' >&2
  exit 1
}
model_manifest_sha256="$actual_manifest_sha256"
python3 - "$gateway_image" "$vllm_image" "$model_manifest_sha256" <<'PYTHON'
import json
import sys
print(json.dumps({
    'gatewayImageId': sys.argv[1],
    'vllmImageId': sys.argv[2],
    'gatewayHealth': 'ready',
    'listeners': ['127.0.0.1:8000', '127.0.0.1:8787'],
    'modelManifestSHA256': sys.argv[3],
    'modelSnapshotContract': 'valid',
    'tailscaleFunnel': False,
    'tailscaleServeProxy': 'http://127.0.0.1:8787',
}, separators=(',', ':')))
PYTHON
REMOTE
}
if ! run_remote_preflight >"$REMOTE_PREFLIGHT_OUTPUT" 2>&1; then
  remote_preflight_json="$(cat "$REMOTE_PREFLIGHT_OUTPUT")"
  fail "DGX preflight failed: $remote_preflight_json"
fi
remote_preflight_json="$(cat "$REMOTE_PREFLIGHT_OUTPUT")"
python3 -c 'import json,sys; json.loads(sys.argv[1])' "$remote_preflight_json" || \
  fail 'DGX preflight did not return valid evidence JSON'

remote_security_snapshot() {
  ssh -o BatchMode=yes -o ConnectTimeout=10 "$DGX_SSH_TARGET" \
    bash -s -- "$DGX_REPO_ROOT" <<'REMOTE'
set -euo pipefail
repo_root="$1"
case "$repo_root" in
  /*) cd "$repo_root" ;;
  *) cd "$HOME/$repo_root" ;;
esac
docker compose --env-file .env exec -T gateway node --input-type=module - <<'NODE'
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
const metricsResponse = await fetch('http://127.0.0.1:8000/metrics');
if (!metricsResponse.ok) {
  throw new Error('vLLM metrics are unavailable');
}
const metricLines = (await metricsResponse.text()).split('\n').filter((line) =>
  line.startsWith('vllm:request_success_total{')
  && line.includes('finished_reason="stop"')
  && line.includes('model_name="fond-calorie-analyzer"')
);
if (metricLines.length === 0) {
  throw new Error('vLLM successful-request counter is unavailable');
}
const vllmSuccessfulRequests = metricLines.reduce((total, line) => {
  const value = Number(line.slice(line.lastIndexOf(' ') + 1));
  if (!Number.isFinite(value)) {
    throw new Error('vLLM successful-request counter is invalid');
  }
  return total + value;
}, 0);
const database = new DatabaseSync('/var/lib/fond/security.sqlite', { readOnly: true });
const hashIdentifier = (value) => createHash('sha256').update(value, 'utf8').digest('hex');
try {
  const installations = database.prepare(`
    SELECT key_id, sign_count, last_used_at
    FROM installations
    ORDER BY key_id
  `).all().map((row) => ({
    keyHash: hashIdentifier(row.key_id),
    signCount: Number(row.sign_count),
    lastUsedAt: Number(row.last_used_at),
  }));
  const recentRequests = database.prepare(`
    SELECT request_id, expires_at
    FROM recent_requests
    ORDER BY request_id
  `).all().map((row) => ({
    requestHash: hashIdentifier(row.request_id),
    expiresAt: Number(row.expires_at),
  }));
  console.log(JSON.stringify({
    installations,
    recentRequests,
    vllmSuccessfulRequests,
  }));
} finally {
  database.close();
}
NODE
REMOTE
}

if ! remote_security_snapshot >"$INITIAL_SNAPSHOT_FILE"; then
  fail 'could not read initial security state'
fi
initial_snapshot="$(cat "$INITIAL_SNAPSHOT_FILE")"
python3 -c 'import json,sys; json.loads(sys.argv[1])' "$initial_snapshot" || \
  fail 'initial security state is invalid'
sleep 5
if ! remote_security_snapshot >"$BEFORE_SNAPSHOT_FILE"; then
  fail 'could not confirm quiescent security state'
fi
before_snapshot="$(cat "$BEFORE_SNAPSHOT_FILE")"
python3 - "$initial_snapshot" "$before_snapshot" <<'PYTHON' || \
  fail 'private-inference environment changed during the quiescence check'
import json
import sys
initial = json.loads(sys.argv[1])
before = json.loads(sys.argv[2])
raise SystemExit(0 if initial == before else 1)
PYTHON

printf 'Building the physical-device Release app with production dependencies...\n'
xcodebuild \
  -project Fond.xcodeproj \
  -scheme Fond \
  -configuration Release \
  -destination "id=$CANONICAL_DEVICE_ID" \
  -derivedDataPath "$DERIVED_DATA" \
  DEVELOPMENT_TEAM="$EXPECTED_TEAM_ID" \
  build

build_settings="$(xcodebuild \
  -project Fond.xcodeproj \
  -scheme Fond \
  -configuration Release \
  -destination "id=$CANONICAL_DEVICE_ID" \
  -derivedDataPath "$DERIVED_DATA" \
  DEVELOPMENT_TEAM="$EXPECTED_TEAM_ID" \
  -showBuildSettings)"
resolved_analyzer_url="$(printf '%s\n' "$build_settings" | awk -F ' = ' \
  '$1 ~ /^[[:space:]]*ANALYZER_BASE_URL$/ { print $2; exit }')"
[[ "$resolved_analyzer_url" == "$EXPECTED_ANALYZER_URL" ]] || \
  fail "Release ANALYZER_BASE_URL is '$resolved_analyzer_url', expected '$EXPECTED_ANALYZER_URL'"

readonly APP_PATH="$DERIVED_DATA/Build/Products/Release-iphoneos/Fond.app"
readonly APP_BINARY="$APP_PATH/Fond"
[[ -d "$APP_PATH" && -x "$APP_BINARY" ]] || fail 'signed Release app product is unavailable'
codesign --verify --deep --strict "$APP_PATH" || fail 'Release app signature verification failed'
codesign -d --entitlements :- "$APP_PATH" >"$ENTITLEMENTS_PLIST" 2>/dev/null || \
  fail 'could not read Release app entitlements'
python3 - "$APP_PATH/Info.plist" "$ENTITLEMENTS_PLIST" \
  "$EXPECTED_BUNDLE_ID" "$EXPECTED_TEAM_ID" <<'PYTHON' || \
  fail 'Release app identity or App Attest entitlement is invalid'
import plistlib
from pathlib import Path
import sys

with Path(sys.argv[1]).open('rb') as file:
    info = plistlib.load(file)
with Path(sys.argv[2]).open('rb') as file:
    entitlements = plistlib.load(file)
expected_bundle = sys.argv[3]
expected_team = sys.argv[4]
expected_application = f'{expected_team}.{expected_bundle}'
if info.get('CFBundleIdentifier') != expected_bundle:
    raise SystemExit('Release bundle identifier does not match')
if entitlements.get('application-identifier') != expected_application:
    raise SystemExit('signed application identifier does not match')
if entitlements.get('com.apple.developer.team-identifier') != expected_team:
    raise SystemExit('signed team identifier does not match')
if entitlements.get('com.apple.developer.devicecheck.appattest-environment') != 'production':
    raise SystemExit('Release App Attest entitlement is not production')
PYTHON
strings "$APP_BINARY" >"$BINARY_STRINGS_FILE" || fail 'could not inspect Release binary strings'
if grep -E \
  'UITestMealAnalyzer|UITestCaptureCamera|ui\.analysis\.offline\.failed|Chicken grain bowl' \
  "$BINARY_STRINGS_FILE" >/dev/null; then
  fail 'fixture-backed analyzer or capture code is present in the Release binary'
fi
app_hash="$(shasum -a 256 "$APP_BINARY" | awk '{ print $1 }')"
[[ "$app_hash" =~ ^[0-9a-f]{64}$ ]] || fail 'could not hash the Release app binary'

cat <<'INSTRUCTIONS'
The signed Release build is ready. Unlock the iPhone, keep its screen awake, and leave Tailscale connected.
Type exactly: phone unlocked and awake
INSTRUCTIONS
IFS= read -r unlock_confirmation
[[ "$unlock_confirmation" == 'phone unlocked and awake' ]] || \
  fail 'operator did not confirm the iPhone was unlocked for installation'
xcrun devicectl device info details --device "$CANONICAL_DEVICE_ID" >/dev/null

printf 'Installing and launching the Release app with disposable acceptance storage...\n'
xcrun devicectl device install app --quiet --device "$CANONICAL_DEVICE_ID" "$APP_PATH"
acceptance_app_installed=true
xcrun devicectl device process launch \
  --quiet \
  --json-output "$APP_LAUNCH_JSON" \
  --terminate-existing \
  --device "$CANONICAL_DEVICE_ID" \
  "$EXPECTED_BUNDLE_ID" \
  -- \
  -physical-acceptance \
  -verification-storage-id \
  "$ACCEPTANCE_STORAGE_ID"
acceptance_app_pid="$(process_identifier_from_json "$APP_LAUNCH_JSON")" || \
  fail "$acceptance_app_pid"

cat <<'INSTRUCTIONS'
On the unlocked iPhone:
1. Confirm Tailscale is connected and Fond is on its normal, already-onboarded Today screen.
2. Capture or select a non-sensitive meal photo that has not been used in a previous acceptance run.
3. Wait for the live analysis candidate to appear; do not accept an offline/manual fallback.
4. Confirm the candidate so the first real request lifecycle completes.
5. Disconnect Tailscale, submit a different unused photo, and confirm Fond retains it for retry.
6. Confirm manual meal entry remains available while private inference is unreachable.
7. Reconnect Tailscale, retry the queued analysis, wait for its live candidate, and confirm it.
Type exactly: live and recovery results shown
INSTRUCTIONS
IFS= read -r operator_confirmation
[[ "$operator_confirmation" == 'live and recovery results shown' ]] || \
  fail 'operator did not confirm the live and recovered private-inference flows'

after_snapshot=''
for _ in {1..15}; do
  if ! remote_security_snapshot >"$CANDIDATE_SNAPSHOT_FILE"; then
    fail 'could not read post-request security state'
  fi
  candidate_snapshot="$(cat "$CANDIDATE_SNAPSHOT_FILE")"
  if python3 - "$before_snapshot" "$candidate_snapshot" <<'PYTHON'
import json
import sys
before = json.loads(sys.argv[1])
after = json.loads(sys.argv[2])
before_installations = before['installations']
after_installations = after['installations']
if len(before_installations) > 1 or len(after_installations) != 1:
    raise SystemExit(1)
current = after_installations[0]
if before_installations:
    previous = before_installations[0]
    if current['keyHash'] != previous['keyHash']:
        raise SystemExit(1)
else:
    previous = {'signCount': 0, 'lastUsedAt': 0}
before_requests = {row['requestHash'] for row in before['recentRequests']}
new_requests = {
    row['requestHash'] for row in after['recentRequests']
    if row['requestHash'] not in before_requests
}
passed = (
    current['signCount'] >= previous['signCount'] + 2
    and current['lastUsedAt'] > previous['lastUsedAt']
    and len(new_requests) >= 1
    and after['vllmSuccessfulRequests'] >= before['vllmSuccessfulRequests'] + 2
)
raise SystemExit(0 if passed else 1)
PYTHON
  then
    after_snapshot="$candidate_snapshot"
    break
  fi
  sleep 2
done
[[ -n "$after_snapshot" ]] || \
  fail 'two uncached live App Attest assertions and analyze-request state transitions were not observed'

purge_acceptance_storage || fail 'could not purge disposable acceptance storage'

mkdir -p "$EVIDENCE_DIR"
timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
readonly receipt_path="$EVIDENCE_DIR/private-inference-release-$timestamp.json"
RECEIPT_PATH="$receipt_path" \
TIMESTAMP="$timestamp" \
APP_HASH="$app_hash" \
DEVICE_ID="$CANONICAL_DEVICE_ID" \
BEFORE_SNAPSHOT="$before_snapshot" \
AFTER_SNAPSHOT="$after_snapshot" \
REMOTE_PREFLIGHT="$remote_preflight_json" \
RECEIPT_ANALYZER_URL="$EXPECTED_ANALYZER_URL" \
RECEIPT_MODEL_REPOSITORY="$EXPECTED_MODEL_REPOSITORY" \
RECEIPT_MODEL_REVISION="$EXPECTED_MODEL_REVISION" \
RECEIPT_MODEL_QUANTIZATION="$EXPECTED_MODEL_QUANTIZATION" python3 - <<'PYTHON'
import hashlib
import json
import os
from pathlib import Path

receipt = {
    'schemaVersion': 1,
    'result': 'passed',
    'timestamp': os.environ['TIMESTAMP'],
    'release': {
        'analyzerUrl': os.environ['RECEIPT_ANALYZER_URL'],
        'appBinarySHA256': os.environ['APP_HASH'],
        'appAttestEnvironment': 'production',
        'bundleIdentifier': 'com.blockmengroup.fond',
        'deviceIdentifierSHA256': hashlib.sha256(
            os.environ['DEVICE_ID'].encode('utf-8')
        ).hexdigest(),
    },
    'model': {
        'repository': os.environ['RECEIPT_MODEL_REPOSITORY'],
        'revision': os.environ['RECEIPT_MODEL_REVISION'],
        'quantization': os.environ['RECEIPT_MODEL_QUANTIZATION'],
    },
    'dgx': json.loads(os.environ['REMOTE_PREFLIGHT']),
    'securityState': {
        'before': json.loads(os.environ['BEFORE_SNAPSHOT']),
        'after': json.loads(os.environ['AFTER_SNAPSHOT']),
    },
}
Path(os.environ['RECEIPT_PATH']).write_text(
    json.dumps(receipt, indent=2, sort_keys=True) + '\n',
    encoding='utf-8',
)
PYTHON
chmod 600 "$receipt_path"
printf 'receipt=%s\n' "$receipt_path"
printf 'private_inference_release_acceptance=passed\n'
