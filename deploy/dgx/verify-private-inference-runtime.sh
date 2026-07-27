#!/usr/bin/env bash
set -euo pipefail

repo_root="$1"
expected_hostname="$2"
expected_repository="$3"
expected_revision="$4"
expected_quantization="$5"
expected_verifier_sha256="$6"
expected_manifest_sha256="$7"
expected_gateway_image_id="$8"
expected_vllm_image_id="$9"
expected_gateway_config_hash="${10}"
expected_vllm_config_hash="${11}"
for image_id in "$expected_gateway_image_id" "$expected_vllm_image_id"; do
  [[ "$image_id" =~ ^sha256:[0-9a-f]{64}$ ]] || {
    printf 'trusted runtime image identifier is invalid\n' >&2
    exit 1
  }
done
for config_hash in "$expected_gateway_config_hash" "$expected_vllm_config_hash"; do
  [[ "$config_hash" =~ ^[0-9a-f]{64}$ ]] || {
    printf 'trusted runtime configuration identifier is invalid\n' >&2
    exit 1
  }
done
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
    'FOND_GATEWAY_HOST': '127.0.0.1',
    'FOND_GATEWAY_PORT': '8787',
    'FOND_SECURITY_DATABASE_PATH': '/var/lib/fond/security.sqlite',
    'FOND_APP_ATTEST_ENVIRONMENT': 'production',
    'FOND_APPLE_BUNDLE_ID': 'com.blockmengroup.fond',
    'FOND_MODEL_REPOSITORY': os.environ['EXPECTED_REPOSITORY'],
    'FOND_APPLE_TEAM_ID': 'KZ48KPF67V',
    'FOND_MODEL_REVISION': os.environ['EXPECTED_REVISION'],
    'FOND_MODEL_QUANTIZATION': os.environ['EXPECTED_QUANTIZATION'],
    'FOND_VLLM_BASE_URL': 'http://127.0.0.1:8000',
    'FOND_VLLM_SERVED_MODEL_NAME': 'fond-calorie-analyzer',
    'FOND_MODEL_TIMEOUT_MILLISECONDS': '60000',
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
tagged_gateway_image="$(docker image inspect fond-gateway:local --format '{{.Id}}')"
tagged_vllm_image="$(docker image inspect fond-vllm:0.20.0-nemotron-omni-audio --format '{{.Id}}')"
[[ "$gateway_image" == "$expected_gateway_image_id" ]] || {
  printf 'running gateway image does not match the trusted Release manifest\n' >&2
  exit 1
}
[[ "$vllm_image" == "$expected_vllm_image_id" ]] || {
  printf 'running vLLM image does not match the trusted Release manifest\n' >&2
  exit 1
}
[[ "$tagged_gateway_image" == "$expected_gateway_image_id" ]] || {
  printf 'gateway deployment tag does not match the trusted Release manifest\n' >&2
  exit 1
}
[[ "$tagged_vllm_image" == "$expected_vllm_image_id" ]] || {
  printf 'vLLM deployment tag does not match the trusted Release manifest\n' >&2
  exit 1
}
gateway_mounts="$(docker inspect --format '{{json .Mounts}}' "$gateway_container")"
gateway_config="$(docker inspect --format '{{json .Config}}' "$gateway_container")"
vllm_mounts="$(docker inspect --format '{{json .Mounts}}' "$vllm_container")"
vllm_config="$(docker inspect --format '{{json .Config}}' "$vllm_container")"
model_directory="$(
  GATEWAY_MOUNTS="$gateway_mounts" \
  GATEWAY_CONFIG="$gateway_config" \
  VLLM_MOUNTS="$vllm_mounts" \
  VLLM_CONFIG="$vllm_config" \
  EXPECTED_GATEWAY_CONFIG_HASH="$expected_gateway_config_hash" \
  EXPECTED_VLLM_CONFIG_HASH="$expected_vllm_config_hash" \
    python3 - "$expected_repository" "$expected_revision" <<'PYTHON'
import json
import os
from pathlib import Path
import sys

gateway_mounts = json.loads(os.environ['GATEWAY_MOUNTS'])
gateway = json.loads(os.environ['GATEWAY_CONFIG'])
vllm_mounts = json.loads(os.environ['VLLM_MOUNTS'])
vllm = json.loads(os.environ['VLLM_CONFIG'])

if (
    len(gateway_mounts) != 1
    or gateway_mounts[0].get('Destination') != '/var/lib/fond'
    or gateway_mounts[0].get('Type') != 'bind'
    or gateway_mounts[0].get('RW') is not True
):
    raise SystemExit('gateway must have only its writable state bind mount')
if gateway.get('User') != '1000:1000':
    raise SystemExit('running gateway user does not match')
if gateway.get('WorkingDir') != '/app':
    raise SystemExit('running gateway working directory does not match')
if gateway.get('Entrypoint') != ['docker-entrypoint.sh']:
    raise SystemExit('running gateway entrypoint does not match')
if gateway.get('Cmd') != ['node', 'dist/server.js']:
    raise SystemExit('running gateway command does not match')
gateway_labels = gateway.get('Labels')
if (
    not isinstance(gateway_labels, dict)
    or gateway_labels.get('com.docker.compose.config-hash')
    != os.environ['EXPECTED_GATEWAY_CONFIG_HASH']
):
    raise SystemExit('running gateway Compose configuration does not match')

if (
    len(vllm_mounts) != 1
    or vllm_mounts[0].get('Destination') != '/model'
    or vllm_mounts[0].get('Type') != 'bind'
    or vllm_mounts[0].get('RW') is not False
):
    raise SystemExit('vLLM must have only its read-only /model bind mount')
expected_vllm_command = [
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
if vllm.get('User') != '10001:10001':
    raise SystemExit('running vLLM user does not match')
if vllm.get('WorkingDir') != '/vllm-workspace':
    raise SystemExit('running vLLM working directory does not match')
if vllm.get('Entrypoint') != ['vllm', 'serve']:
    raise SystemExit('running vLLM entrypoint does not match')
if vllm.get('Cmd') != expected_vllm_command:
    raise SystemExit('running vLLM command does not match')
vllm_labels = vllm.get('Labels')
if (
    not isinstance(vllm_labels, dict)
    or vllm_labels.get('com.docker.compose.config-hash')
    != os.environ['EXPECTED_VLLM_CONFIG_HASH']
):
    raise SystemExit('running vLLM Compose configuration does not match')

source = Path(vllm_mounts[0]['Source']).resolve()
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
python3 - "$gateway_image" "$vllm_image" "$actual_manifest_sha256" <<'PYTHON'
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
