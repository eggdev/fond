#!/usr/bin/env bash
set -euo pipefail

readonly SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
readonly MODEL_REPOSITORY='nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4'
readonly MODEL_REVISION='dc5f0b0bfddf8b6e0f5891475be9af05b80126fe'
readonly VLLM_IMAGE='vllm/vllm-openai@sha256:871fc9b75a97dc6f58449bfb2aa30cab685c87a8bf6b4519a75c4760c1f8bcd8'
readonly MODEL_MANIFEST="$SCRIPT_DIR/model-snapshot-manifest.json"
readonly TOKEN_FILE="${TOKEN_FILE:-$HOME/.config/fond/hf-token}"
readonly MODEL_ROOT="${MODEL_ROOT:-$HOME/fond-inference/models}"
readonly MODEL_DIR="$MODEL_ROOT/$MODEL_REPOSITORY/$MODEL_REVISION"

fail() {
  printf 'download-model: %s\n' "$1" >&2
  exit 1
}

[[ -f "$MODEL_MANIFEST" ]] || fail "missing model manifest: $MODEL_MANIFEST"
[[ -f "$TOKEN_FILE" && -s "$TOKEN_FILE" ]] || fail "missing non-empty token file: $TOKEN_FILE"
[[ "$(stat -c '%a' "$TOKEN_FILE")" == '600' ]] || fail 'token file must have mode 600'
[[ "$(uname -m)" == 'aarch64' ]] || fail 'DGX Spark ARM64 host required'

mkdir -p "$MODEL_DIR"
available_kib="$(df -Pk "$MODEL_ROOT" 2>/dev/null | awk 'NR == 2 { print $4 }')"
[[ "$available_kib" =~ ^[0-9]+$ ]] || fail 'unable to determine free model storage'
(( available_kib >= 40 * 1024 * 1024 )) || fail 'at least 40 GiB free storage is required'

chmod 700 "$MODEL_ROOT" "$MODEL_ROOT/$MODEL_REPOSITORY" "$MODEL_DIR"
chmod -R u+rwX,go-rwx "$MODEL_DIR"

uid="$(id -u)"
gid="$(id -g)"
docker run --rm \
  --interactive \
  --user "$uid:$gid" \
  --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,nodev,size=2g,uid="$uid",gid="$gid",mode=700 \
  --security-opt no-new-privileges \
  --cap-drop ALL \
  --env HOME=/tmp \
  --env HF_HOME=/tmp/huggingface \
  --env HF_XET_CACHE=/tmp/huggingface/xet \
  --env HF_XET_CHUNK_CACHE_SIZE_BYTES=0 \
  --env HF_HUB_DISABLE_TELEMETRY=1 \
  --env DO_NOT_TRACK=1 \
  --mount "type=bind,source=$TOKEN_FILE,target=/run/secrets/hf-token,readonly" \
  --mount "type=bind,source=$MODEL_DIR,target=/tmp/model" \
  --entrypoint python3 \
  "$VLLM_IMAGE" - "$MODEL_REPOSITORY" "$MODEL_REVISION" <<'PYTHON'
from pathlib import Path
import sys
from huggingface_hub import snapshot_download

token = Path('/run/secrets/hf-token').read_text(encoding='utf-8').strip()
if not token.startswith('hf_'):
    raise SystemExit('invalid Hugging Face read token')
snapshot_download(
    repo_id=sys.argv[1],
    revision=sys.argv[2],
    local_dir='/tmp/model',
    token=token,
    max_workers=4,
)
PYTHON

rm -rf -- "$MODEL_DIR/.cache"
chmod -R a-w,a+rX "$MODEL_DIR"
python3 "$SCRIPT_DIR/verify-model-snapshot.py" \
  "$MODEL_DIR" \
  "$MODEL_MANIFEST" \
  "$MODEL_REPOSITORY" \
  "$MODEL_REVISION"
printf 'MODEL_DIR=%s\nMODEL_REVISION=%s\nmodel_download=complete\n' \
  "$MODEL_DIR" "$MODEL_REVISION"
