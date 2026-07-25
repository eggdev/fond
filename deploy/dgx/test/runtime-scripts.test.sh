#!/usr/bin/env bash
set -euo pipefail

readonly ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../../.." && pwd)"
readonly DEPLOY="$ROOT/deploy/dgx"
readonly COMPOSE_JSON="$(mktemp)"
readonly TEST_ROOT="$(mktemp -d)"
trap 'rm -f "$COMPOSE_JSON"; chmod -R u+w "$TEST_ROOT" 2>/dev/null || true; rm -rf "$TEST_ROOT"' EXIT

bash -n "$DEPLOY/download-model.sh"
bash -n "$DEPLOY/spike-runtime.sh"
bash -n "$DEPLOY/inventory.sh"
bash -n "$DEPLOY/accept-private-inference-release.sh"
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

python3 - "$DEPLOY/spike-runtime.sh" <<'PYTHON'
from pathlib import Path
import sys

text = Path(sys.argv[1]).read_text(encoding='utf-8')
assert "baseUrl: new URL('http://127.0.0.1:8000')" in text
assert 'timeoutMilliseconds: 60_000' in text
assert 'http://vllm:8000' not in text
assert '6722e948a44f36a804bd762638c496bcaf971b7bda46a6b3301811d61d616831' in text
assert 'analysis.schemaVersion !== 3' in text
assert 'analysis.model !== expectedModel' in text
assert 'totalCalories < 100 || totalCalories > 3_000' in text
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
printf 'release_eligible=false\n'
