#!/usr/bin/env bash
set -euo pipefail

readonly ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../../.." && pwd)"
readonly DEPLOY="$ROOT/deploy/dgx"
readonly COMPOSE_JSON="$(mktemp)"
readonly TEST_ROOT="$(mktemp -d)"
readonly APPROVED_GATEWAY_IMAGE_ID='sha256:bac0158702ede75f0a9f790bec40d51d358147ebd0bf22e77f9bbf10adbe88f5'
readonly APPROVED_VLLM_IMAGE_ID='sha256:97a2aed338b050efa89be4a18de503ad6b0b3dad4d7f541498c392f7f1b86490'
readonly APPROVED_GATEWAY_CONFIG_HASH='86d2ec2a47622c01cb9d0c94ee7c4ec12c7f17f49c5d33646f3035f933bc4b88'
readonly APPROVED_VLLM_CONFIG_HASH='c8b7b87251a431877a7493725347098ee8b15d134f21287e2081f5b7c0014b10'
trap 'rm -f "$COMPOSE_JSON"; chmod -R u+w "$TEST_ROOT" 2>/dev/null || true; rm -rf "$TEST_ROOT"' EXIT

bash -n "$DEPLOY/download-model.sh"
bash -n "$DEPLOY/spike-runtime.sh"
bash -n "$DEPLOY/inventory.sh"
bash -n "$DEPLOY/accept-private-inference-release.sh"
bash -n "$DEPLOY/verify-private-inference-deployment.sh"
bash -n "$DEPLOY/verify-private-inference-runtime.sh"
bash -n "$DEPLOY/verify-release-binary.sh"
python3 - "$DEPLOY/accept-private-inference-release.sh" <<'PYTHON'
from pathlib import Path
import sys

text = Path(sys.argv[1]).read_text(encoding='utf-8')
assert '-physical-acceptance' in text
assert '-verification-storage-id' in text
assert 'ACCEPTANCE_STORAGE_ID=' in text
assert 'device process terminate' in text
assert '-purge-verification-storage' in text
assert 'purge_acceptance_storage' in text
assert '''    "$EXPECTED_BUNDLE_ID" \\
    -- \\
    -purge-verification-storage \\''' in text
assert '''  "$EXPECTED_BUNDLE_ID" \\
  -- \\
  -physical-acceptance \\''' in text
assert text.count('verify-private-inference-deployment.sh') == 2
assert text.count('verify-release-binary.sh') == 2
assert 'run_remote_preflight()' not in text
assert "printf 'physical_device_exercised=true" in text
assert "printf 'app_attest_exercised=true" in text
assert 'without XCTest or launch arguments' not in text
PYTHON
mkdir -p "$TEST_ROOT/bin" "$TEST_ROOT/models"
if env -u FOND_DGX_SSH_TARGET -u FOND_IPHONE_DEVICE_ID \
  "$DEPLOY/accept-private-inference-release.sh" \
  >"$TEST_ROOT/acceptance-rejection.log" 2>&1; then
  printf 'physical acceptance unexpectedly ran without required identities\n' >&2
  exit 1
fi
grep -Fq \
  'private-inference-acceptance: set FOND_DGX_SSH_TARGET to the private DGX SSH target' \
  "$TEST_ROOT/acceptance-rejection.log"
if grep -Fq 'private_inference_release_acceptance=passed' \
  "$TEST_ROOT/acceptance-rejection.log"; then
  printf 'physical acceptance emitted a pass marker on rejection\n' >&2
  exit 1
fi

mkdir -p "$TEST_ROOT/helper-bin" "$TEST_ROOT/Simulator.app"
cat > "$TEST_ROOT/helper-bin/ssh" <<'SH'
#!/usr/bin/env bash
set -euo pipefail
printf '%s\n' "$*" > "$HELPER_SSH_CALL"
cat >"$HELPER_SSH_STDIN"
if [[ "${HELPER_SSH_FAIL:-0}" != 0 ]]; then
  printf 'RAW-REMOTE-DETAIL-MUST-NOT-LEAK\n' >&2
  exit 42
fi
printf '%s\n' '{"gatewayImageId":"sha256:gateway","vllmImageId":"sha256:vllm","gatewayHealth":"ready","listeners":["127.0.0.1:8000","127.0.0.1:8787"],"modelManifestSHA256":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","modelSnapshotContract":"valid","tailscaleFunnel":false,"tailscaleServeProxy":"http://127.0.0.1:8787"}'
SH
chmod +x "$TEST_ROOT/helper-bin/ssh"
deployment_output="$(
  PATH="$TEST_ROOT/helper-bin:$PATH" \
  HELPER_SSH_CALL="$TEST_ROOT/helper-ssh-call" \
  HELPER_SSH_STDIN="$TEST_ROOT/helper-ssh-stdin" \
  FOND_DGX_SSH_TARGET='test@spark-27d2.local' \
  FOND_DGX_REPO_ROOT='test/repository' \
    "$DEPLOY/verify-private-inference-deployment.sh"
)"
python3 - "$deployment_output" <<'PYTHON'
import json
import sys

evidence = json.loads(sys.argv[1])
assert evidence["gatewayHealth"] == "ready"
assert evidence["modelSnapshotContract"] == "valid"
assert evidence["tailscaleFunnel"] is False
PYTHON
grep -Fq 'test@spark-27d2.local' "$TEST_ROOT/helper-ssh-call"
grep -Fq 'ServerAliveInterval=15' "$TEST_ROOT/helper-ssh-call"
grep -Fq 'timeout --signal=TERM --kill-after=10s 120s bash -s -- test/repository' \
  "$TEST_ROOT/helper-ssh-call"
grep -Fq "$APPROVED_GATEWAY_IMAGE_ID" "$TEST_ROOT/helper-ssh-call"
grep -Fq "$APPROVED_VLLM_IMAGE_ID" "$TEST_ROOT/helper-ssh-call"
grep -Fq "$APPROVED_GATEWAY_CONFIG_HASH" "$TEST_ROOT/helper-ssh-call"
grep -Fq "$APPROVED_VLLM_CONFIG_HASH" "$TEST_ROOT/helper-ssh-call"
cmp "$DEPLOY/verify-private-inference-runtime.sh" "$TEST_ROOT/helper-ssh-stdin"
if PATH="$TEST_ROOT/helper-bin:$PATH" \
  HELPER_SSH_CALL="$TEST_ROOT/helper-ssh-call" \
  HELPER_SSH_FAIL=1 \
  FOND_DGX_SSH_TARGET='test@spark-27d2.local' \
  HELPER_SSH_STDIN="$TEST_ROOT/helper-ssh-stdin" \
  FOND_DGX_REPO_ROOT='test/repository' \
    "$DEPLOY/verify-private-inference-deployment.sh" \
    >"$TEST_ROOT/deployment-helper-failure.log" 2>&1; then
  printf 'deployment helper accepted a failed remote preflight\n' >&2
  exit 1
fi
if grep -Fq 'RAW-REMOTE-DETAIL-MUST-NOT-LEAK' \
  "$TEST_ROOT/deployment-helper-failure.log"; then
  printf 'deployment helper leaked raw remote failure output\n' >&2
  exit 1
fi
if env -u FOND_DGX_SSH_TARGET "$DEPLOY/verify-private-inference-deployment.sh" \
  >"$TEST_ROOT/deployment-helper-rejection.log" 2>&1; then
  printf 'deployment helper unexpectedly ran without a DGX target\n' >&2
  exit 1
fi
grep -Fq 'private-inference-deployment: set FOND_DGX_SSH_TARGET' \
  "$TEST_ROOT/deployment-helper-rejection.log"
for unsafe_target in \
  '-oProxyCommand=touch /tmp/pwned' '-Fgate@spark-27d2.local' 'public.example.com'; do
  if FOND_DGX_SSH_TARGET="$unsafe_target" \
    "$DEPLOY/verify-private-inference-deployment.sh" \
    >"$TEST_ROOT/deployment-target-rejection.log" 2>&1; then
    printf 'deployment helper accepted an unapproved SSH target\n' >&2
    exit 1
  fi
  grep -Fq 'approved private DGX SSH destination' \
    "$TEST_ROOT/deployment-target-rejection.log"
done

readonly REMOTE_REPO="$TEST_ROOT/remote-runtime-repo"
readonly REMOTE_BIN="$TEST_ROOT/remote-runtime-bin"
readonly REMOTE_MODEL_REPOSITORY='nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4'
readonly REMOTE_MODEL_REVISION='dc5f0b0bfddf8b6e0f5891475be9af05b80126fe'
readonly REMOTE_MODEL_DIRECTORY="$REMOTE_REPO/models/$REMOTE_MODEL_REPOSITORY/$REMOTE_MODEL_REVISION"
mkdir -p "$REMOTE_BIN" "$REMOTE_MODEL_DIRECTORY"
touch "$REMOTE_REPO/.env" "$REMOTE_REPO/compose.yaml"
cp "$DEPLOY/verify-model-snapshot.py" "$REMOTE_REPO/verify-model-snapshot.py"
cp "$DEPLOY/model-snapshot-manifest.json" "$REMOTE_REPO/model-snapshot-manifest.json"
cp "$DEPLOY/spike-runtime.sh" "$REMOTE_REPO/spike-runtime.sh"
cp "$DEPLOY/canary-expectations.json" "$REMOTE_REPO/canary-expectations.json"

cat > "$REMOTE_BIN/docker" <<'SH'
#!/usr/bin/env bash
set -euo pipefail
case "$*" in
  'compose --env-file .env ps --services --status running')
    if [[ "${REMOTE_FAILURE:-}" == services ]]; then
      printf 'gateway\n'
    else
      printf 'gateway\nvllm\n'
    fi
    ;;
  'compose --env-file .env exec -T gateway env')
    cat <<EOF
FOND_GATEWAY_HOST=127.0.0.1
FOND_GATEWAY_PORT=8787
FOND_SECURITY_DATABASE_PATH=/var/lib/fond/security.sqlite
FOND_APP_ATTEST_ENVIRONMENT=production
FOND_APPLE_BUNDLE_ID=com.blockmengroup.fond
FOND_APPLE_TEAM_ID=$([[ "${REMOTE_FAILURE:-}" == environment-team ]] && printf WRONGTEAM || printf KZ48KPF67V)
FOND_MODEL_REPOSITORY=$REMOTE_MODEL_REPOSITORY
FOND_MODEL_REVISION=$REMOTE_MODEL_REVISION
FOND_MODEL_QUANTIZATION=$([[ "${REMOTE_FAILURE:-}" == environment-quantization ]] && printf bad || printf nvfp4)
FOND_VLLM_BASE_URL=http://127.0.0.1:8000
FOND_VLLM_SERVED_MODEL_NAME=$([[ "${REMOTE_FAILURE:-}" == environment-served-model ]] && printf wrong-model || printf fond-calorie-analyzer)
FOND_MODEL_TIMEOUT_MILLISECONDS=$([[ "${REMOTE_FAILURE:-}" == environment-timeout ]] && printf 1 || printf 60000)
EOF
    ;;
  'compose --env-file .env ps -q gateway') printf 'gateway-container\n' ;;
  'compose --env-file .env ps -q vllm') printf 'vllm-container\n' ;;
  'inspect --format {{.Image}} gateway-container')
    [[ "${REMOTE_FAILURE:-}" == gateway-image ]] && printf 'sha256:%064d\n' 0 || printf '%s\n' "$APPROVED_GATEWAY_IMAGE_ID"
    ;;
  'inspect --format {{.Image}} vllm-container')
    [[ "${REMOTE_FAILURE:-}" == vllm-image ]] && printf 'sha256:%064d\n' 0 || printf '%s\n' "$APPROVED_VLLM_IMAGE_ID"
    ;;
  'image inspect fond-gateway:local --format {{.Id}}')
    [[ "${REMOTE_FAILURE:-}" == gateway-tag ]] && printf 'sha256:%064d\n' 0 || printf '%s\n' "$APPROVED_GATEWAY_IMAGE_ID"
    ;;
  'image inspect fond-vllm:0.20.0-nemotron-omni-audio --format {{.Id}}')
    [[ "${REMOTE_FAILURE:-}" == vllm-tag ]] && printf 'sha256:%064d\n' 0 || printf '%s\n' "$APPROVED_VLLM_IMAGE_ID"
    ;;
  'inspect --format {{json .Mounts}} gateway-container')
    if [[ "${REMOTE_FAILURE:-}" == gateway-mount ]]; then
      printf '[{"Destination":"/var/lib/fond","Type":"bind","RW":true,"Source":"/state"},{"Destination":"/app/dist","Type":"bind","RW":false,"Source":"/override"}]\n'
    else
      printf '[{"Destination":"/var/lib/fond","Type":"bind","RW":true,"Source":"/state"}]\n'
    fi
    ;;
  'inspect --format {{json .Config}} gateway-container')
    cat <<JSON
{"User":"1000:1000","WorkingDir":"/app","Entrypoint":["docker-entrypoint.sh"],"Cmd":["$([[ "${REMOTE_FAILURE:-}" == gateway-command ]] && printf sh || printf node)","dist/server.js"],"Labels":{"com.docker.compose.config-hash":"$([[ "${REMOTE_FAILURE:-}" == gateway-config-hash ]] && printf bad || printf %s "$APPROVED_GATEWAY_CONFIG_HASH")"}}
JSON
    ;;
  'inspect --format {{json .Mounts}} vllm-container')
    if [[ "${REMOTE_FAILURE:-}" == vllm-extra-mount ]]; then
      printf '[{"Destination":"/model","Type":"bind","RW":false,"Source":"%s"},{"Destination":"/vllm-workspace/vllm","Type":"bind","RW":false,"Source":"/override"}]\n' \
        "$REMOTE_MODEL_DIRECTORY"
    else
      printf '[{"Destination":"/model","Type":"bind","RW":%s,"Source":"%s"}]\n' \
        "$([[ "${REMOTE_FAILURE:-}" == mount ]] && printf true || printf false)" \
        "$REMOTE_MODEL_DIRECTORY"
    fi
    ;;
  'inspect --format {{json .Config}} vllm-container')
    cat <<JSON
{"User":"10001:10001","WorkingDir":"/vllm-workspace","Entrypoint":["vllm","serve"],"Cmd":["--model","/model","--served-model-name","$([[ "${REMOTE_FAILURE:-}" == vllm-command ]] && printf wrong || printf fond-calorie-analyzer)","--host","127.0.0.1","--port","8000","--trust-remote-code","--max-num-seqs","1","--max-model-len","32768","--gpu-memory-utilization","0.70","--limit-mm-per-prompt","{\"image\":1}","--reasoning-parser","nemotron_v3","--disable-uvicorn-access-log","--generation-config","vllm"],"Labels":{"com.docker.compose.config-hash":"$([[ "${REMOTE_FAILURE:-}" == vllm-config-hash ]] && printf bad || printf %s "$APPROVED_VLLM_CONFIG_HASH")"}}
JSON
    ;;
  *) printf 'unexpected docker call: %s\n' "$*" >&2; exit 97 ;;
esac
SH
cat > "$REMOTE_BIN/curl" <<'SH'
#!/usr/bin/env bash
set -euo pipefail
case "${*: -1}" in
  */health)
    [[ "${REMOTE_FAILURE:-}" == health ]] && printf '{"status":"bad"}\n' || printf '{"status":"ok"}\n'
    ;;
  */ready) printf '{"status":"ready"}\n' ;;
  *) exit 97 ;;
esac
SH
cat > "$REMOTE_BIN/ss" <<'SH'
#!/usr/bin/env bash
if [[ "${REMOTE_FAILURE:-}" == listeners ]]; then
  printf 'LISTEN 0 4096 0.0.0.0:8000 0.0.0.0:*\n'
else
  printf 'LISTEN 0 4096 127.0.0.1:8000 0.0.0.0:*\n'
  printf 'LISTEN 0 4096 127.0.0.1:8787 0.0.0.0:*\n'
fi
SH
cat > "$REMOTE_BIN/tailscale" <<'SH'
#!/usr/bin/env bash
set -euo pipefail
if [[ "$*" == 'serve status --json' ]]; then
  if [[ "${REMOTE_FAILURE:-}" == tailscale ]]; then
    printf '{}\n'
  else
    printf '{"TCP":{"443":{"HTTPS":true}},"Web":{"spark-27d2.taild8ff28.ts.net:443":{"Handlers":{"/":{"Proxy":"http://127.0.0.1:8787"}}}}}\n'
  fi
elif [[ "$*" == 'serve get-config --all' ]]; then
  printf '{"version":"0.0.1"}\n'
else
  exit 97
fi
SH
cat > "$REMOTE_BIN/python3" <<'SH'
#!/usr/bin/env bash
set -euo pipefail
if [[ "${1:-}" == './verify-model-snapshot.py' ]]; then
  [[ "${REMOTE_FAILURE:-}" == model ]] && exit 42
  printf 'model_snapshot_sha256_manifest=valid\n'
else
  exec "$REAL_PYTHON3" "$@"
fi
SH
cat > "$REMOTE_BIN/sha256sum" <<'SH'
#!/usr/bin/env bash
set -euo pipefail
"$REAL_SHASUM" -a 256 "$@"
SH
chmod +x "$REMOTE_BIN/"*

readonly REMOTE_VERIFIER_SHA="$(shasum -a 256 "$REMOTE_REPO/verify-model-snapshot.py" | awk '{print $1}')"
readonly REMOTE_MANIFEST_SHA="$(shasum -a 256 "$REMOTE_REPO/model-snapshot-manifest.json" | awk '{print $1}')"
export REMOTE_MODEL_REPOSITORY REMOTE_MODEL_REVISION REMOTE_MODEL_DIRECTORY
export APPROVED_GATEWAY_IMAGE_ID APPROVED_VLLM_IMAGE_ID
export APPROVED_GATEWAY_CONFIG_HASH APPROVED_VLLM_CONFIG_HASH

run_remote_runtime() {
  PATH="$REMOTE_BIN:$PATH" \
  REAL_PYTHON3="$(command -v python3)" \
  REAL_SHASUM="$(command -v shasum)" \
  REMOTE_FAILURE="${1:-}" \
    "$DEPLOY/verify-private-inference-runtime.sh" \
      "$REMOTE_REPO" \
      'spark-27d2.taild8ff28.ts.net' \
      "$REMOTE_MODEL_REPOSITORY" \
      "$REMOTE_MODEL_REVISION" \
      nvfp4 \
      "$REMOTE_VERIFIER_SHA" \
      "$REMOTE_MANIFEST_SHA" \
      "$APPROVED_GATEWAY_IMAGE_ID" \
      "$APPROVED_VLLM_IMAGE_ID" \
      "$APPROVED_GATEWAY_CONFIG_HASH" \
      "$APPROVED_VLLM_CONFIG_HASH"
}

remote_runtime_output="$(run_remote_runtime '')"
python3 - "$remote_runtime_output" <<'PYTHON'
import json
import sys
evidence = json.loads(sys.argv[1])
assert evidence["gatewayHealth"] == "ready"
assert evidence["listeners"] == ["127.0.0.1:8000", "127.0.0.1:8787"]
assert evidence["tailscaleFunnel"] is False
assert evidence["modelSnapshotContract"] == "valid"
PYTHON
for remote_failure in \
  services health listeners tailscale \
  environment-team environment-quantization environment-served-model environment-timeout \
  gateway-image vllm-image gateway-tag vllm-tag \
  gateway-mount gateway-command gateway-config-hash \
  mount vllm-extra-mount vllm-command vllm-config-hash model; do
  if run_remote_runtime "$remote_failure" \
    >"$TEST_ROOT/remote-$remote_failure.log" 2>&1; then
    printf 'remote runtime accepted invalid %s state\n' "$remote_failure" >&2
    exit 1
  fi
done

printf 'int main(void) { return 0; }\n' >"$TEST_ROOT/release-binary.c"
xcrun --sdk iphonesimulator clang \
  -target arm64-apple-ios18.0-simulator \
  -o "$TEST_ROOT/Simulator.app/Fond" \
  "$TEST_ROOT/release-binary.c"
binary_output="$("$DEPLOY/verify-release-binary.sh" \
  --app "$TEST_ROOT/Simulator.app" \
  --platform simulator)"
[[ "$binary_output" == *'release_binary_sha256='* ]]
[[ "$binary_output" == *'release_binary_verification=passed'* ]]
mkdir -p "$TEST_ROOT/Invalid.app"
printf '#!/usr/bin/env bash\nexit 0\n' >"$TEST_ROOT/Invalid.app/Fond"
chmod +x "$TEST_ROOT/Invalid.app/Fond"
if "$DEPLOY/verify-release-binary.sh" \
  --app "$TEST_ROOT/Invalid.app" \
  --platform simulator \
  >"$TEST_ROOT/binary-format-rejection.log" 2>&1; then
  printf 'binary helper accepted a non-Mach-O executable\n' >&2
  exit 1
fi
grep -Fq 'Mach-O platform does not match' "$TEST_ROOT/binary-format-rejection.log"
printf 'const char marker[] = "UITestMealAnalyzer"; int main(void) { return marker[0]; }\n' \
  >"$TEST_ROOT/fixture-binary.c"
xcrun --sdk iphonesimulator clang \
  -target arm64-apple-ios18.0-simulator \
  -o "$TEST_ROOT/Simulator.app/Fond" \
  "$TEST_ROOT/fixture-binary.c"
if "$DEPLOY/verify-release-binary.sh" \
  --app "$TEST_ROOT/Simulator.app" \
  --platform simulator \
  >"$TEST_ROOT/binary-helper-rejection.log" 2>&1; then
  printf 'binary helper accepted fixture-backed Release content\n' >&2
  exit 1
fi
grep -Fq 'fixture-backed analyzer or capture code is present' \
  "$TEST_ROOT/binary-helper-rejection.log"

xcrun --sdk iphoneos clang \
  -target arm64-apple-ios18.0 \
  -o "$TEST_ROOT/Simulator.app/Fond" \
  "$TEST_ROOT/release-binary.c"
python3 - "$TEST_ROOT/Simulator.app/Info.plist" "$TEST_ROOT/device-entitlements.plist" <<'PYTHON'
import plistlib
from pathlib import Path
import sys

with Path(sys.argv[1]).open("wb") as file:
    plistlib.dump({"CFBundleIdentifier": "com.blockmengroup.fond"}, file)
with Path(sys.argv[2]).open("wb") as file:
    plistlib.dump(
        {
            "application-identifier": "KZ48KPF67V.com.blockmengroup.fond",
            "com.apple.developer.team-identifier": "KZ48KPF67V",
            "com.apple.developer.devicecheck.appattest-environment": "production",
        },
        file,
    )
PYTHON
cat > "$TEST_ROOT/helper-bin/codesign" <<'SH'
#!/usr/bin/env bash
set -euo pipefail
case "$*" in
  '--verify --deep --strict '*) ;;
  '-d --verbose=4 '*)
    if [[ "${CODESIGN_ADHOC:-0}" == 1 ]]; then
      printf 'Signature=adhoc\nTeamIdentifier=not set\n' >&2
    else
      printf 'Authority=Apple Development: Test (KZ48KPF67V)\nTeamIdentifier=KZ48KPF67V\n' >&2
    fi
    ;;
  '-d -r- '*)
    printf 'designated => identifier "com.blockmengroup.fond" and anchor apple generic\n' >&2
    ;;
  '-d --entitlements :- '*) cat "$CODESIGN_ENTITLEMENTS" ;;
  *) printf 'unexpected codesign call: %s\n' "$*" >&2; exit 97 ;;
esac
SH
chmod +x "$TEST_ROOT/helper-bin/codesign"
device_binary_output="$(
  PATH="$TEST_ROOT/helper-bin:$PATH" \
  CODESIGN_ENTITLEMENTS="$TEST_ROOT/device-entitlements.plist" \
    "$DEPLOY/verify-release-binary.sh" \
      --app "$TEST_ROOT/Simulator.app" \
      --platform device
)"
[[ "$device_binary_output" == *'release_binary_verification=passed'* ]]
if PATH="$TEST_ROOT/helper-bin:$PATH" \
  CODESIGN_ADHOC=1 \
  CODESIGN_ENTITLEMENTS="$TEST_ROOT/device-entitlements.plist" \
    "$DEPLOY/verify-release-binary.sh" \
      --app "$TEST_ROOT/Simulator.app" \
      --platform device \
      >"$TEST_ROOT/device-signature-rejection.log" 2>&1; then
  printf 'binary helper accepted an ad hoc device signature\n' >&2
  exit 1
fi
grep -Fq 'Apple signing identity is invalid' \
  "$TEST_ROOT/device-signature-rejection.log"

mkdir -p "$TEST_ROOT/preflight-bin"
printf '\xff\xd8\xfffixture\n' > "$TEST_ROOT/smoke-meal.jpg"
cat > "$TEST_ROOT/preflight-bin/stat" <<'SH'
#!/usr/bin/env bash
printf '10\n'
SH
cat > "$TEST_ROOT/preflight-bin/sha256sum" <<'SH'
#!/usr/bin/env bash
printf '%s  %s\n' "$PROBE_IMAGE_SHA256" "${*: -1}"
SH
cat > "$TEST_ROOT/preflight-bin/docker" <<'SH'
#!/usr/bin/env bash
printf 'docker must not run during fixture preflight\n' >&2
exit 99
SH
chmod +x "$TEST_ROOT/preflight-bin/"*
if PATH="$TEST_ROOT/preflight-bin:$PATH" \
  PROBE_IMAGE_FILE="$TEST_ROOT/smoke-meal.jpg" \
  PROBE_IMAGE_SHA256='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' \
  CANARY_EXPECTATIONS_FILE="$DEPLOY/canary-expectations.json" \
    "$DEPLOY/spike-runtime.sh" --preflight \
    >"$TEST_ROOT/canary-override-rejection.log" 2>&1; then
  printf 'canary runtime accepted fixture overrides outside test mode\n' >&2
  exit 1
fi
grep -Fq 'canary overrides require FOND_CANARY_TEST_MODE=1' \
  "$TEST_ROOT/canary-override-rejection.log"

preflight_output="$(
  PATH="$TEST_ROOT/preflight-bin:$PATH" \
  FOND_CANARY_TEST_MODE=1 \
  PROBE_IMAGE_FILE="$TEST_ROOT/smoke-meal.jpg" \
  PROBE_IMAGE_SHA256='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' \
  CANARY_EXPECTATIONS_FILE="$DEPLOY/canary-expectations.json" \
    "$DEPLOY/spike-runtime.sh" --preflight
)"
[[ "$preflight_output" == 'canary_fixture_preflight=passed' ]]
if PATH="$TEST_ROOT/preflight-bin:$PATH" \
  FOND_CANARY_TEST_MODE=1 \
  PROBE_IMAGE_FILE="$TEST_ROOT/smoke-meal.jpg" \
  PROBE_IMAGE_SHA256='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' \
  CANARY_EXPECTATIONS_FILE="$DEPLOY/canary-expectations.json" \
    "$DEPLOY/spike-runtime.sh" >"$TEST_ROOT/missing-validator.log" 2>&1; then
  printf 'canary runtime accepted a missing trusted validator\n' >&2
  exit 1
fi
grep -Fq 'trusted canary validator is missing or empty' \
  "$TEST_ROOT/missing-validator.log"
python3 - "$DEPLOY/verify-model-snapshot.py" "$DEPLOY/model-snapshot-manifest.json" <<'PYTHON'
import ast
import json
from pathlib import Path
import sys

ast.parse(Path(sys.argv[1]).read_text(encoding='utf-8'))
manifest = json.loads(Path(sys.argv[2]).read_text(encoding='utf-8'))
assert manifest['schemaVersion'] == 1
assert len(manifest['files']) == 26
assert all(len(entry['sha256']) == 64 for entry in manifest['files'])
PYTHON
mkdir -p "$TEST_ROOT/verifier-model"
python3 - "$TEST_ROOT/verifier-model" "$TEST_ROOT/verifier-manifest.json" <<'PYTHON'
import hashlib
import json
from pathlib import Path
import sys

model_directory = Path(sys.argv[1])
payload = b'verified model fixture\n'
(model_directory / 'fixture.bin').write_bytes(payload)
Path(sys.argv[2]).write_text(json.dumps({
    'schemaVersion': 1,
    'repository': 'test/model',
    'revision': '0123456789abcdef0123456789abcdef01234567',
    'files': [{
        'path': 'fixture.bin',
        'size': len(payload),
        'sha256': hashlib.sha256(payload).hexdigest(),
    }],
}), encoding='utf-8')
PYTHON
chmod -R a-w "$TEST_ROOT/verifier-model"
verifier_output="$(
  python3 "$DEPLOY/verify-model-snapshot.py" \
    "$TEST_ROOT/verifier-model" \
    "$TEST_ROOT/verifier-manifest.json" \
    test/model \
    0123456789abcdef0123456789abcdef01234567
)"
[[ "$verifier_output" == 'model_snapshot_sha256_manifest=valid' ]]
chmod u+w "$TEST_ROOT/verifier-model/fixture.bin"
if python3 "$DEPLOY/verify-model-snapshot.py" \
  "$TEST_ROOT/verifier-model" \
  "$TEST_ROOT/verifier-manifest.json" \
  test/model \
  0123456789abcdef0123456789abcdef01234567 \
  >"$TEST_ROOT/verifier-rejection.log" 2>&1; then
  printf 'model verifier accepted a writable snapshot file\n' >&2
  exit 1
fi
grep -Fq 'writable snapshot path' "$TEST_ROOT/verifier-rejection.log"
chmod -R u+w "$TEST_ROOT/verifier-model"
mkdir -p "$TEST_ROOT/verifier-model/.cache"
printf 'untrusted cache payload\n' >"$TEST_ROOT/verifier-model/.cache/secret"
chmod -R a-w "$TEST_ROOT/verifier-model"
if python3 "$DEPLOY/verify-model-snapshot.py" \
  "$TEST_ROOT/verifier-model" \
  "$TEST_ROOT/verifier-manifest.json" \
  test/model \
  0123456789abcdef0123456789abcdef01234567 \
  >"$TEST_ROOT/verifier-cache-rejection.log" 2>&1; then
  printf 'model verifier accepted an unmanifested cache file\n' >&2
  exit 1
fi
grep -Fq 'unexpected snapshot files: .cache/secret' \
  "$TEST_ROOT/verifier-cache-rejection.log"
chmod -R u+w "$TEST_ROOT/verifier-model"
rm -rf "$TEST_ROOT/verifier-model/.cache"
printf 'hf_test-token' > "$TEST_ROOT/hf-token"
chmod 600 "$TEST_ROOT/hf-token"
cat > "$TEST_ROOT/bin/uname" <<'SH'
#!/usr/bin/env bash
printf 'aarch64\n'
SH
cat > "$TEST_ROOT/bin/stat" <<'SH'
#!/usr/bin/env bash
[[ "${1:-}" == -c && "${2:-}" == %a ]] || exit 2
printf '600\n'
SH
cat > "$TEST_ROOT/bin/df" <<'SH'
#!/usr/bin/env bash
printf 'Filesystem 1024-blocks Used Available Capacity Mounted on\n'
printf 'test 100000000 1 50000000 1%% /tmp\n'
SH
cat > "$TEST_ROOT/bin/docker" <<'SH'
#!/usr/bin/env bash
set -euo pipefail
interactive=false
read_only=false
token_read_only=false
chunk_cache_disabled=false
telemetry_disabled=false
model_dir=''
for argument in "$@"; do
  case "$argument" in
    -i|--interactive) interactive=true ;;
    --read-only) read_only=true ;;
    HF_XET_CHUNK_CACHE_SIZE_BYTES=0) chunk_cache_disabled=true ;;
    HF_HUB_DISABLE_TELEMETRY=1) telemetry_disabled=true ;;
    type=bind,source=*,target=/run/secrets/hf-token,readonly)
      token_read_only=true
      ;;
    type=bind,source=*,target=/tmp/model)
      model_dir="${argument#type=bind,source=}"
      model_dir="${model_dir%,target=/tmp/model}"
      ;;
  esac
done
[[ "$interactive" == true ]] || exit 0
[[ "$read_only" == true ]]
[[ "$token_read_only" == true ]]
[[ "$chunk_cache_disabled" == true ]]
[[ "$telemetry_disabled" == true ]]
model_program="$(cat)"
[[ -n "$model_program" && -n "$model_dir" ]]
python3 - "$model_dir" <<'PYTHON'
import json
from pathlib import Path
import sys

model_dir = Path(sys.argv[1])
weights = {
    'model-00001-of-00003.safetensors': 9_999_356_664,
    'model-00002-of-00003.safetensors': 9_993_385_656,
    'model-00003-of-00003.safetensors': 2_416_291_872,
}
(model_dir / 'config.json').write_text(
    json.dumps({'architectures': ['NemotronH_Nano_Omni_Reasoning_V3']}),
    encoding='utf-8',
)
(model_dir / 'model.safetensors.index.json').write_text(
    json.dumps({'weight_map': {str(index): filename for index, filename in enumerate(weights)}}),
    encoding='utf-8',
)
for filename, size in weights.items():
    with (model_dir / filename).open('wb') as weight:
        weight.truncate(size)
PYTHON
SH
chmod +x "$TEST_ROOT/bin/uname" "$TEST_ROOT/bin/stat" "$TEST_ROOT/bin/df" "$TEST_ROOT/bin/docker"

if download_output="$(
  PATH="$TEST_ROOT/bin:$PATH" \
  TOKEN_FILE="$TEST_ROOT/hf-token" \
  MODEL_ROOT="$TEST_ROOT/models" \
  "$DEPLOY/download-model.sh" 2>&1
)"; then
  printf 'model downloader accepted synthetic unverified weights\n' >&2
  exit 1
fi
[[ "$download_output" == *'verify-model-snapshot: missing snapshot files:'* ]]
printf 'model_download_contract=valid\n'

docker compose --project-directory "$DEPLOY" \
  --env-file "$DEPLOY/.env.example" config --format json > "$COMPOSE_JSON"

python3 - "$COMPOSE_JSON" <<'PYTHON'
import json
from pathlib import Path
import sys

config = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
services = config['services']
vllm = services['vllm']
gateway = services['gateway']

assert vllm['image'] == 'fond-vllm:0.20.0-nemotron-omni-audio'
assert vllm['platform'] == 'linux/arm64'
assert vllm['user'] == '10001:10001'
assert vllm['read_only'] is True
assert vllm['restart'] == 'unless-stopped'
assert vllm['gpus'] == [{'count': -1}]
assert any(entry.startswith('/tmp:') and 'noexec' in entry for entry in vllm['tmpfs'])
assert any(entry.startswith('/jit:') and 'exec' in entry for entry in vllm['tmpfs'])
assert not vllm.get('ports')
assert vllm['network_mode'] == 'host'
assert '--max-num-seqs' in vllm['command']
assert vllm['command'][vllm['command'].index('--max-num-seqs') + 1] == '1'
assert '--disable-uvicorn-access-log' in vllm['command']
assert vllm['command'][vllm['command'].index('--host') + 1] == '127.0.0.1'
assert vllm['environment']['HF_HUB_OFFLINE'] == '1'
assert 'HF_TOKEN' not in vllm['environment']
for variable, path in {
    'TORCH_HOME': '/tmp/torch',
    'TORCH_EXTENSIONS_DIR': '/jit/torch-extensions',
    'TORCHINDUCTOR_CACHE_DIR': '/jit/torchinductor',
    'TRITON_CACHE_DIR': '/jit/triton',
    'CUDA_CACHE_PATH': '/jit/cuda',
    'XDG_CACHE_HOME': '/tmp/cache',
    'VLLM_CACHE_ROOT': '/tmp/vllm',
    'NUMBA_CACHE_DIR': '/jit/numba',
}.items():
    assert vllm['environment'][variable] == path
assert all(volume.get('read_only') for volume in vllm['volumes'])
assert vllm['healthcheck']['test'][1] == 'python3'

assert gateway['platform'] == 'linux/arm64'
assert gateway['user'] == '1000:1000'
assert gateway['read_only'] is True
assert gateway['restart'] == 'unless-stopped'
assert not gateway.get('ports')
assert gateway['environment']['FOND_GATEWAY_HOST'] == '127.0.0.1'
assert gateway['environment']['FOND_GATEWAY_PORT'] == '8787'
assert gateway['network_mode'] == 'host'
assert gateway['environment']['FOND_VLLM_BASE_URL'] == 'http://127.0.0.1:8000'
assert gateway['environment']['FOND_MODEL_TIMEOUT_MILLISECONDS'] == '60000'
assert gateway['environment']['FOND_MODEL_REVISION'] == 'dc5f0b0bfddf8b6e0f5891475be9af05b80126fe'
assert gateway['environment']['FOND_APPLE_TEAM_ID'] == 'KZ48KPF67V'
assert gateway['depends_on']['vllm']['condition'] == 'service_healthy'
assert gateway['healthcheck']['test'][1] == 'node'
assert not config.get('networks')

print('compose_security_contract=valid')
PYTHON

python3 - "$DEPLOY/vllm.Dockerfile" <<'PYTHON'
from pathlib import Path
import sys

text = Path(sys.argv[1]).read_text(encoding='utf-8')
assert text.startswith('FROM vllm/vllm-openai@sha256:871fc9b75a97dc6f58449bfb2aa30cab685c87a8bf6b4519a75c4760c1f8bcd8\n')
for dependency in ('av==18.0.0', 'scipy==1.18.0', 'soundfile==0.14.0', 'soxr==1.1.0'):
    assert dependency in text
assert 'groupadd --gid 10001 vllm' in text
assert 'useradd --uid 10001 --gid 10001' in text
assert text.rstrip().endswith('USER 10001:10001')
PYTHON

python3 - "$DEPLOY/tailscale-policy-fragment.hujson" <<'PYTHON'
import json
from pathlib import Path
import sys

policy = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
assert policy['hosts'] == {'fond-iphone': '100.110.83.106', 'fond-dgx': '100.88.14.22'}
assert policy['grants'] == [{'src': ['fond-iphone'], 'dst': ['fond-dgx'], 'ip': ['tcp:443']}]
assert policy['tests'][0]['accept'] == ['fond-dgx:443']
assert policy['tests'][0]['deny'] == ['fond-dgx:8787']
assert policy['tests'][1]['deny'] == ['fond-dgx:443', 'fond-dgx:8787']
PYTHON

python3 - "$DEPLOY/spike-runtime.sh" "$DEPLOY/canary-expectations.json" <<'PYTHON'
import json
from pathlib import Path
import sys

text = Path(sys.argv[1]).read_text(encoding='utf-8')
expectations = json.loads(Path(sys.argv[2]).read_text(encoding='utf-8'))
assert "baseUrl: new URL('http://127.0.0.1:8000')" in text
assert 'timeoutMilliseconds: expectations.timeoutMilliseconds' in text
assert 'http://vllm:8000' not in text
assert '6722e948a44f36a804bd762638c496bcaf971b7bda46a6b3301811d61d616831' in text
assert '--volume "$CANARY_VALIDATOR_FILE:/app/dist/canaryValidator.js:ro"' in text
assert '/canary-expectations.json:ro' in text
assert 'validateCanaryAnalysis(' in text
assert '--preflight' in text
assert 'EXPECTED_PROBE_IMAGE_SHA256' in text
assert 'EXPECTED_CANARY_EXPECTATIONS_SHA256' in text
assert 'FOND_CANARY_TEST_MODE' in text
assert 'FOND_CANARY_DEPLOY_DIR' in text
assert 'CANARY_VALIDATOR_FILE' in text
assert 'EXPECTED_CANARY_VALIDATOR_SHA256' in text
assert 'console.log(JSON.stringify(analysis))' not in text
assert expectations['schemaVersion'] == 1
assert expectations['analysisSchemaVersion'] == 3
assert expectations['timeoutMilliseconds'] == 60_000
assert expectations['itemCount'] == {'minimum': 1, 'maximum': 12}
assert len(expectations['relevantFoodConcepts']) >= 3
PYTHON

python3 - "$ROOT/FondGateway/Dockerfile" <<'PYTHON'
from pathlib import Path
import sys

text = Path(sys.argv[1]).read_text(encoding='utf-8')
pin = 'node:24.13.0-bookworm-slim@sha256:39d7b5d7dbd148ee6b48a4755b06fa15338b3b0bbd59695d3980055596bae3c4'
assert text.count(pin) == 2
assert 'USER 1000:1000' in text
print('gateway_image_contract=valid')
PYTHON

printf 'deterministic_deployment_contracts=passed\n'
printf 'uses_test_doubles=true\n'
printf 'deployment_contracts_release_eligible=false\n'
