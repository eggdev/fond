#!/usr/bin/env bash
set -euo pipefail

readonly SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
readonly EXPECTED_ANALYZER_HOST='spark-27d2.taild8ff28.ts.net'
readonly EXPECTED_DGX_SSH_HOST='spark-27d2.local'
readonly EXPECTED_MODEL_REPOSITORY='nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4'
readonly EXPECTED_MODEL_REVISION='dc5f0b0bfddf8b6e0f5891475be9af05b80126fe'
readonly EXPECTED_MODEL_QUANTIZATION='nvfp4'
readonly DGX_SSH_TARGET="${FOND_DGX_SSH_TARGET:-}"
readonly DGX_REPO_ROOT="${FOND_DGX_REPO_ROOT:-fond-inference/source/deploy/dgx}"

fail() {
  printf 'private-inference-deployment: %s\n' "$1" >&2
  exit 1
}

for command in awk cat mktemp python3 rm shasum ssh; do
  command -v "$command" >/dev/null 2>&1 || fail "missing required command: $command"
done
[[ -n "$DGX_SSH_TARGET" ]] || fail 'set FOND_DGX_SSH_TARGET to the private DGX SSH target'
[[ "$DGX_SSH_TARGET" != *$'\n'* ]] || fail 'DGX SSH target must be single-line'
[[ "$DGX_SSH_TARGET" =~ ^([A-Za-z0-9._][A-Za-z0-9._-]*@)?${EXPECTED_DGX_SSH_HOST//./[.]}$ ]] || \
  fail "FOND_DGX_SSH_TARGET must use the approved private DGX SSH destination: $EXPECTED_DGX_SSH_HOST"
if [[ ! "$DGX_REPO_ROOT" =~ ^/?[A-Za-z0-9._/-]+$ ]] ||
  [[ "/$DGX_REPO_ROOT/" == *'/../'* ]]; then
  fail 'FOND_DGX_REPO_ROOT must be a safe absolute or home-relative path'
fi
[[ -f "$SCRIPT_DIR/verify-model-snapshot.py" ]] || \
  fail 'trusted model verifier is missing from the Mac checkout'
[[ -f "$SCRIPT_DIR/model-snapshot-manifest.json" ]] || \
  fail 'trusted model manifest is missing from the Mac checkout'
[[ -f "$SCRIPT_DIR/runtime-image-manifest.json" ]] || \
  fail 'trusted runtime image manifest is missing from the Mac checkout'
[[ -x "$SCRIPT_DIR/verify-private-inference-runtime.sh" ]] || \
  fail 'trusted private inference runtime verifier is missing from the Mac checkout'

readonly EXPECTED_MODEL_VERIFIER_SHA256="$(
  shasum -a 256 "$SCRIPT_DIR/verify-model-snapshot.py" | awk '{ print $1 }'
)"
readonly EXPECTED_MODEL_MANIFEST_SHA256="$(
  shasum -a 256 "$SCRIPT_DIR/model-snapshot-manifest.json" | awk '{ print $1 }'
)"
runtime_image_ids="$(
  python3 - "$SCRIPT_DIR/runtime-image-manifest.json" <<'PYTHON'
import json
from pathlib import Path
import re
import sys

manifest = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
expected_keys = {
    'schemaVersion',
    'gatewayImageId',
    'vllmImageId',
    'gatewayConfigHash',
    'vllmConfigHash',
}
if not isinstance(manifest, dict) or set(manifest) != expected_keys:
    raise SystemExit('runtime image manifest has unexpected keys')
if type(manifest['schemaVersion']) is not int or manifest['schemaVersion'] != 1:
    raise SystemExit('runtime image manifest schema is invalid')
for key in ('gatewayImageId', 'vllmImageId'):
    value = manifest[key]
    if not isinstance(value, str) or re.fullmatch(r'sha256:[0-9a-f]{64}', value) is None:
        raise SystemExit(f'runtime image manifest {key} is invalid')
for key in ('gatewayConfigHash', 'vllmConfigHash'):
    value = manifest[key]
    if not isinstance(value, str) or re.fullmatch(r'[0-9a-f]{64}', value) is None:
        raise SystemExit(f'runtime image manifest {key} is invalid')
print('\t'.join([
    manifest['gatewayImageId'],
    manifest['vllmImageId'],
    manifest['gatewayConfigHash'],
    manifest['vllmConfigHash'],
]))
PYTHON
)" || fail 'trusted runtime image manifest is invalid'
IFS=$'\t' read -r \
  EXPECTED_GATEWAY_IMAGE_ID EXPECTED_VLLM_IMAGE_ID \
  EXPECTED_GATEWAY_CONFIG_HASH EXPECTED_VLLM_CONFIG_HASH <<<"$runtime_image_ids"
readonly \
  EXPECTED_GATEWAY_IMAGE_ID EXPECTED_VLLM_IMAGE_ID \
  EXPECTED_GATEWAY_CONFIG_HASH EXPECTED_VLLM_CONFIG_HASH
readonly OUTPUT_FILE="$(mktemp -t fond-dgx-preflight.XXXXXX)"
trap 'rm -f "$OUTPUT_FILE"' EXIT
printf -v REMOTE_COMMAND \
  'timeout --signal=TERM --kill-after=10s 120s bash -s -- %q %q %q %q %q %q %q %q %q %q %q' \
  "$DGX_REPO_ROOT" \
  "$EXPECTED_ANALYZER_HOST" \
  "$EXPECTED_MODEL_REPOSITORY" \
  "$EXPECTED_MODEL_REVISION" \
  "$EXPECTED_MODEL_QUANTIZATION" \
  "$EXPECTED_MODEL_VERIFIER_SHA256" \
  "$EXPECTED_MODEL_MANIFEST_SHA256" \
  "$EXPECTED_GATEWAY_IMAGE_ID" \
  "$EXPECTED_VLLM_IMAGE_ID" \
  "$EXPECTED_GATEWAY_CONFIG_HASH" \
  "$EXPECTED_VLLM_CONFIG_HASH"
readonly REMOTE_COMMAND

if ! ssh -o BatchMode=yes -o ConnectTimeout=10 \
  -o ServerAliveInterval=15 -o ServerAliveCountMax=2 \
  "$DGX_SSH_TARGET" "$REMOTE_COMMAND" \
  <"$SCRIPT_DIR/verify-private-inference-runtime.sh" >"$OUTPUT_FILE" 2>&1; then
  fail 'DGX preflight failed; inspect the private host directly for sanitized diagnostics'
fi

python3 -c 'import json,sys; json.loads(sys.stdin.read())' <"$OUTPUT_FILE" || \
  fail 'DGX preflight did not return valid evidence JSON'
cat "$OUTPUT_FILE"
