#!/usr/bin/env bash
set -euo pipefail

readonly SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
readonly REPO_ROOT="$(cd -- "$SCRIPT_DIR/../.." && pwd)"
readonly EXPECTED_ANALYZER_URL='https://spark-27d2.taild8ff28.ts.net'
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
[[ -x "$SCRIPT_DIR/verify-private-inference-deployment.sh" ]] || \
  fail 'private inference deployment verifier is missing from the Mac checkout'
[[ -x "$SCRIPT_DIR/verify-release-binary.sh" ]] || \
  fail 'Release binary verifier is missing from the Mac checkout'

cd "$REPO_ROOT"
temporary_directory="$(mktemp -d -t fond-private-inference.XXXXXX)"
readonly DEVICES_JSON="$temporary_directory/devices.json"
readonly DERIVED_DATA="$temporary_directory/DerivedData"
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

if ! FOND_DGX_SSH_TARGET="$DGX_SSH_TARGET" \
  FOND_DGX_REPO_ROOT="$DGX_REPO_ROOT" \
  "$SCRIPT_DIR/verify-private-inference-deployment.sh" \
  >"$REMOTE_PREFLIGHT_OUTPUT" 2>&1; then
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
if ! binary_verification="$(
  "$SCRIPT_DIR/verify-release-binary.sh" --app "$APP_PATH" --platform device
)"; then
  fail 'Release binary verification failed'
fi
[[ "$(printf '%s\n' "$binary_verification" | \
  grep -Ec '^release_binary_verification=passed$')" == 1 ]] || \
  fail 'Release binary verifier did not report exactly one pass marker'
[[ "$(printf '%s\n' "$binary_verification" | \
  grep -Ec '^release_binary_sha256=[0-9a-f]{64}$')" == 1 ]] || \
  fail 'Release binary verifier did not report exactly one SHA-256'
app_hash="$(printf '%s\n' "$binary_verification" | \
  awk -F= '$1 == "release_binary_sha256" { print $2 }')"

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
printf 'physical_device_exercised=true\n'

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
printf 'app_attest_exercised=true\n'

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
