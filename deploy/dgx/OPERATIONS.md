# Fond DGX Spark operations

This is the linear production runbook for the single supported path:

iPhone → private Tailscale Serve HTTPS → host-loopback FondGateway on `127.0.0.1:8787` → host-loopback vLLM 0.20.0 on `127.0.0.1:8000` → pinned Nemotron NVFP4 snapshot.

There is no Funnel, public ingress, LAN listener, cloud fallback, runtime Hugging Face credential, or second model. Run commands from the repository root on the Mac unless a block says **DGX**. Do not run an approval-gated block until Brendan explicitly approves it.

Pinned values:

- Spark: `spark-27d2.taild8ff28.ts.net` / `100.88.14.22`
- iPhone: `iphone171.taild8ff28.ts.net` / `100.110.83.106`
- Model: `nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4`
- Model revision: `dc5f0b0bfddf8b6e0f5891475be9af05b80126fe`
- vLLM: `0.20.0`, ARM64 manifest `sha256:871fc9b75a97dc6f58449bfb2aa30cab685c87a8bf6b4519a75c4760c1f8bcd8`
- Runtime audio extras required by the model card: `av 18.0.0`, `scipy 1.18.0`, `soundfile 0.14.0`, `soxr 1.1.0`
- Gateway Node base: `24.13.0`, ARM64 manifest `sha256:39d7b5d7dbd148ee6b48a4755b06fa15338b3b0bbd59695d3980055596bae3c4`
- Apple App Attest app ID: `KZ48KPF67V.com.blockmengroup.fond`

The model card explicitly lists DGX Spark, NVFP4, and vLLM 0.20.0 support. It reports a 21 GB checkpoint and no Hugging Face access gate. Governing terms remain the [NVIDIA Open Model Agreement](https://www.nvidia.com/en-us/agreements/enterprise-software/nvidia-open-model-agreement/). Sources: [model card](https://huggingface.co/nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4), [Tailscale Serve CLI](https://tailscale.com/docs/reference/tailscale-cli/serve), and [Tailscale grants](https://tailscale.com/docs/reference/syntax/grants). Tailscale docs were last validated by Tailscale in January 2026; the installed Spark client is 1.98.4.

## 1. Connect and inventory

**Mac** — this is the first command to run in the morning:

```bash
ssh clydeedgar@spark-27d2.local
```

Expected: a shell prompt on `spark-27d2`. If name resolution fails, retry `ssh clydeedgar@spark-27d2.taild8ff28.ts.net`. If authentication fails, fix the SSH key or local network/Tailscale login; do not enable password SSH or reset the Spark.

**DGX**:

```bash
set -euo pipefail
printf '== OS / ARCH ==\n'; . /etc/os-release; printf '%s\n' "$PRETTY_NAME"; uname -m
printf '== GPU / CUDA DRIVER ==\n'; nvidia-smi --query-gpu=name,driver_version --format=csv,noheader
printf '== DOCKER ==\n'; docker version --format 'client={{.Client.Version}} server={{.Server.Version}} arch={{.Server.Arch}}'; docker compose version
printf '== STORAGE ==\n'; df -h "$HOME"
printf '== TAILSCALE ==\n'; tailscale version; tailscale status --json | python3 -c 'import json,sys; d=json.load(sys.stdin); print(d["BackendState"], d["Self"]["DNSName"], *d["Self"]["TailscaleIPs"])'
```

Expected: Ubuntu 24.04.4 LTS, `aarch64`, `NVIDIA GB10` with driver `580.159.03`, Docker `29.2.1` server `arm64`, Compose `v5.0.2`, about 3.4 TB free, Tailscale `1.98.4`, and `Running spark-27d2.taild8ff28.ts.net.` with `100.88.14.22`. If architecture is not `aarch64`, stop. If `nvidia-smi` fails, reboot normally once and recheck; if it still fails, repair the NVIDIA driver/container runtime before continuing. If Docker is unavailable to this user, stop and correct Docker group/service access; do not use a root-owned deployment. If free storage is below 40 GiB, remove unrelated data only after owner approval. If Tailscale is not `Running`, restore the existing login; do not reset or re-enroll the node.

Verify GPU access from the exact pinned vLLM image without downloading model weights:

```bash
docker run --rm --gpus all --entrypoint python3 \
  vllm/vllm-openai@sha256:871fc9b75a97dc6f58449bfb2aa30cab685c87a8bf6b4519a75c4760c1f8bcd8 \
  -c 'import torch; print(torch.cuda.is_available(), torch.cuda.get_device_name(0))'
```

Expected: `True NVIDIA GB10`. This pulls the pinned vLLM image if absent and therefore requires approval for a multi-gigabyte download. If Docker reports no matching ARM64 manifest, stop: confirm the digest with `docker buildx imagetools inspect vllm/vllm-openai:v0.20.0`; do not substitute an AMD64 image. If CUDA is false or the GPU device cannot be opened, verify `nvidia-smi`, `docker info`, and the NVIDIA container runtime before continuing.

Exit so the source can be copied from the Mac:

```bash
exit
```

Expected: return to the Mac shell. If nested SSH sessions exist, repeat until `pwd` shows the local Fond checkout.

## 2. Copy the clean deployment source

**Mac**:

```bash
ssh clydeedgar@spark-27d2.local 'mkdir -p "$HOME/fond-inference/source/FondGateway" "$HOME/fond-inference/source/deploy/dgx"'
rsync -a --delete --exclude node_modules --exclude dist \
  FondGateway/ clydeedgar@spark-27d2.local:fond-inference/source/FondGateway/
rsync -a --delete --exclude .env --exclude evidence/ \
  deploy/dgx/ clydeedgar@spark-27d2.local:fond-inference/source/deploy/dgx/
ssh clydeedgar@spark-27d2.local
```

Expected: both `rsync` commands exit 0 without transferring `node_modules`, `dist`, `.env`, tokens, or images; the final command returns to the DGX shell. If `rsync` is missing on either endpoint, stop and obtain approval before installing it. If a transfer is interrupted, rerun the same commands; `--delete` applies only inside the two new Fond source directories.

**DGX**:

```bash
cd "$HOME/fond-inference/source/deploy/dgx"
cp .env.example .env
mkdir -p "$HOME/fond-inference/state"
chmod 700 "$HOME/fond-inference" "$HOME/fond-inference/state"
printf 'source=%s\nuid=%s gid=%s\n' "$PWD" "$(id -u)" "$(id -g)"
```

Expected: source ends in `/fond-inference/source/deploy/dgx`, UID/GID are `1000 1000`, and `.env` names the pinned snapshot and private state directory. If UID/GID differ, edit only `FOND_UID` and `FOND_GID` in `.env` to the printed numeric values before continuing. If directory creation fails, check ownership and free storage; do not use `chmod 777`.

Validate scripts and the fully rendered Compose contract before any service starts:

```bash
./test/runtime-scripts.test.sh
```

Expected:

```text
model_download_contract=valid
compose_security_contract=valid
gateway_image_contract=valid
deterministic_deployment_contracts=passed
uses_test_doubles=true
deployment_contracts_release_eligible=false
```

If any deterministic contract fails, stop and recopy the repository version. `model_download_contract=valid` specifically proves that the embedded Python downloader is delivered to the container over interactive stdin and that the SHA-256 verifier rejects synthetic snapshot files. These checks use command doubles and are not release acceptance. Do not hand-edit away digest, host-loopback, non-root, read-only, or healthcheck assertions. Both containers deliberately use host networking so they can share loopback; binding both application listeners to `127.0.0.1` is the isolation control.

## 3. Review terms and create the Hugging Face read-token file

The model is public (`gated=false`), so Hugging Face has no click-through gate. Review and accept the NVIDIA agreement before downloading:

```bash
python3 - <<'PY'
import json, urllib.request
url = 'https://huggingface.co/api/models/nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4'
model = json.load(urllib.request.urlopen(url, timeout=30))
print('gated=', model.get('gated'), 'revision=', model['sha'])
PY
printf '%s\n' 'Terms: https://www.nvidia.com/en-us/agreements/enterprise-software/nvidia-open-model-agreement/'
read -r -p 'After reviewing, type ACCEPT to continue: ' ACCEPTANCE
[[ "$ACCEPTANCE" == ACCEPT ]] && echo 'model_terms=accepted' || { echo 'Stop: terms not accepted' >&2; exit 1; }
unset ACCEPTANCE
```

Expected: `gated= False revision=dc5f...26fe` and then `model_terms=accepted`. A 401/403 here means Hugging Face access or network policy is blocking metadata; confirm the URL in a browser and do not continue. A different revision means upstream moved; keep the pinned revision and verify that it remains downloadable rather than silently changing the pin.

Create a fine-grained Hugging Face token with read-only access in the Hugging Face UI, then enter it without echoing or putting it in shell history:

```bash
install -d -m 700 "$HOME/.config/fond"
umask 077
read -r -s -p 'Paste Hugging Face read token: ' HF_READ_TOKEN; printf '\n'
printf '%s' "$HF_READ_TOKEN" > "$HOME/.config/fond/hf-token"
unset HF_READ_TOKEN
[[ "$(stat -c '%a' "$HOME/.config/fond/hf-token")" == 600 ]] && \
  echo 'hf_token_file=mode-600' || { echo 'invalid token permissions' >&2; exit 1; }
```

Expected: only `hf_token_file=mode-600`; the token itself never prints. If the mode is not 600, run `chmod 600 ~/.config/fond/hf-token` and recheck. If the token was pasted into a command or log, revoke it in Hugging Face and create a new read-only token.

## 4. Download and pin the one model

**APPROVAL REQUIRED — downloads approximately 21 GB of weights and any absent pinned image layers.**

```bash
cd "$HOME/fond-inference/source/deploy/dgx"
./download-model.sh
```

Expected final lines:

```text
model_snapshot_sha256_manifest=valid
MODEL_DIR=/home/clydeedgar/fond-inference/models/nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4/dc5f0b0bfddf8b6e0f5891475be9af05b80126fe
MODEL_REVISION=dc5f0b0bfddf8b6e0f5891475be9af05b80126fe
model_download=complete
```

The downloader runs as the current numeric DGX user, mounts the mode-600 token read-only, keeps the container root read-only, and bind-mounts the host snapshot at `/tmp/model` beneath a writable tmpfs. The large files still land directly in `$HOME/fond-inference/models`; the tmpfs holds only small Hugging Face working files. The Xet chunk cache is disabled, telemetry is disabled, and local Hugging Face cache metadata is removed before verification so it is never mounted into the runtime. On completion `verify-model-snapshot.py` verifies the checked-in revision manifest, exact file allowlist, sizes, and SHA-256 for every one of the 26 snapshot files, rejects symlinks and incomplete or unexpected files, and requires the entire runtime snapshot to be immutable. The runtime Compose services contain no token and run with `HF_HUB_OFFLINE=1`.

If download fails with 401/403, verify the token is a current fine-grained **read** token, review the NVIDIA agreement, and test without putting the token in process arguments, environment variables, or output:

```bash
python3 - <<'PY'
from pathlib import Path
from urllib.request import Request, urlopen

token = Path.home().joinpath(".config/fond/hf-token").read_text()
request = Request(
    "https://huggingface.co/api/models/nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4",
    headers={"Authorization": f"Bearer {token}"},
)
with urlopen(request, timeout=30):
    pass
print("huggingface_access=ok")
PY
```

Expected: `huggingface_access=ok`. If it still returns 401/403, replace/re-scope the token; do not place it in `.env` or Compose. If interrupted, rerun `./download-model.sh`; `snapshot_download` resumes the same immutable revision and existing `.incomplete` files. A warning mentioning `Could not set the permissions` and a root path like `/tmp_<uuid>` means an obsolete script still mounts at `/model`: rerun `./test/runtime-scripts.test.sh`, require `model_download_contract=valid`, and recopy the current script before retrying. If it reports insufficient storage, free at least 40 GiB and rerun.

## 5. Build and start vLLM and FondGateway

**APPROVAL REQUIRED — pulls/builds images and starts persistent Docker services.**

```bash
cd "$HOME/fond-inference/source/deploy/dgx"
docker compose --env-file .env build vllm gateway
docker image inspect fond-vllm:0.20.0-nemotron-omni-audio --format 'vllm_runtime_image={{.Id}}'
docker compose --env-file .env up -d --wait --wait-timeout 900
docker compose --env-file .env ps
```

Expected: the build prints `vllm_runtime_image=sha256:<content ID>` for the local runtime assembled from the pinned upstream ARM64 manifest and four pinned audio wheels; `docker compose ... --wait` exits zero only after `vllm` and `gateway` are both healthy. Startup can take several minutes while vLLM loads the 21 GB snapshot. Compose grants all NVIDIA GPUs to vLLM and uses Linux host networking without publishing any Docker ports. The vLLM CLI binds host loopback `127.0.0.1:8000`; FondGateway binds host loopback `127.0.0.1:8787`. Neither listener accepts LAN or tailnet traffic directly; step 9 later exposes only gateway port 8787 through Tailscale Serve. If either image build fails, rerun the specific build with `--no-cache` and fix the first pip or npm error rather than using a mutable substitute. If either service restarts repeatedly, use the troubleshooting section before continuing.

Confirm the immutable image, non-root users, read-only roots, offline model runtime, host network mode, and absence of Docker port publishing:

```bash
docker inspect fond-inference-vllm-1 fond-inference-gateway-1 \
  --format '{{.Name}} user={{.Config.User}} readonly={{.HostConfig.ReadonlyRootfs}} restart={{.HostConfig.RestartPolicy.Name}} network={{.HostConfig.NetworkMode}} ports={{json .HostConfig.PortBindings}}'
docker inspect fond-inference-vllm-1 \
  --format 'image={{.Image}} offline={{range .Config.Env}}{{if eq . "HF_HUB_OFFLINE=1"}}true{{end}}{{end}}'
```

Expected: vLLM user `10001:10001`, gateway user `1000:1000`, both `readonly=true restart=unless-stopped network=host ports={}`, and vLLM prints `offline=true`. Host networking is safe here only because both application commands are pinned to `127.0.0.1`; if either `--host`/`FOND_GATEWAY_HOST` differs, run `docker compose down`, recopy `compose.yaml`, validate, and recreate. Do not publish any Docker port.

If vLLM reports `Failed to infer device type`, render the GPU request and require `[{'count': -1}]`:

```bash
docker compose --env-file .env config --format json \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["services"]["vllm"]["gpus"])'
```

If the result is absent or different, recopy the repository `compose.yaml`; do not start without `gpus: all`. If startup reports `failed to map segment from shared object` under `/tmp/triton`, recopy the repository `compose.yaml` and require separate mounts for general non-executable `/tmp` and executable `/jit`; Triton and TorchInductor must point only at the bounded, ephemeral `/jit` tmpfs.

## 6. Probe vLLM model compatibility (not release acceptance)

Place one non-sensitive meal JPEG at the fixed path. From the Mac, export or rename a photo to `~/Downloads/fond-smoke-meal.jpg`, then copy it:

```bash
scp "$HOME/Downloads/fond-smoke-meal.jpg" \
  clydeedgar@spark-27d2.local:.config/fond/smoke-meal.jpg
```

Expected: one file transfers successfully. If the local file is absent, create/export it at that exact path first. If SCP fails, fix SSH connectivity; do not upload a personal image to any cloud service.

**DGX**:

```bash
chmod 600 "$HOME/.config/fond/smoke-meal.jpg"
cd "$HOME/fond-inference/source/deploy/dgx"
./spike-runtime.sh
```

Expected:

```text
schemaVersion=3
model=nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4@dc5f0b0bfddf8b6e0f5891475be9af05b80126fe#nvfp4
items=<nonnegative integer>
vllm_model_compatibility=passed
gateway_http_exercised=false
app_attest_exercised=false
release_eligible=false
```

This is the only model compatibility probe. It sends one JPEG through the production role profile, strict JSON schema, and semantic decoder. It bypasses FondGateway HTTP, App Attest, Tailscale, and the iPhone, so it is never release-eligible. The physical gate in step 10 is the only command allowed to report private-inference release acceptance.

If vLLM reports an unsupported/model architecture error, verify the exact image and revision:

```bash
docker inspect fond-inference-vllm-1 --format '{{.Config.Image}} {{.Image}}'
grep '^FROM ' vllm.Dockerfile
python3 -c 'import json; print(json.load(open("/home/clydeedgar/fond-inference/models/nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4/dc5f0b0bfddf8b6e0f5891475be9af05b80126fe/config.json"))["architectures"])'
```

Expected: local image tag `fond-vllm:0.20.0-nemotron-omni-audio`, its `sha256:` content ID, pinned upstream digest `871fc9...`, and the Nemotron Omni architecture list. If all pins are correct and vLLM 0.20.0 still rejects the architecture, save `docker compose logs --no-log-prefix vllm`, stop the stack, and report the compatibility failure. Do not test another model.

If CUDA/GPU initialization fails, rerun the GPU probe from step 1. If memory is exhausted, reduce context without changing model:

```bash
python3 - <<'PY'
from pathlib import Path
p = Path('compose.yaml')
s = p.read_text()
s = s.replace('      - "32768"\n      - --gpu-memory-utilization\n      - "0.70"', '      - "16384"\n      - --gpu-memory-utilization\n      - "0.65"')
if s == p.read_text(): raise SystemExit('expected memory settings not found')
p.write_text(s)
PY
docker compose --env-file .env up -d --force-recreate vllm gateway
```

Expected: both services return healthy. If OOM persists, stop and capture sanitized vLLM logs; do not change model or quantization.

If the smoke test times out, confirm vLLM is already healthy and rerun the same smoke once warm. If it still reaches the production 60-second model deadline, stop and report the observed latency. If the gateway reports `MODEL_INVALID_RESPONSE`, verify the exact revision, restart once, and rerun; do not relax the JSON schema or log the private response body.

## 7. Check local health and readiness

**DGX**:

```bash
curl --silent --show-error --fail http://127.0.0.1:8787/health; printf '\n'
curl --silent --show-error --fail http://127.0.0.1:8787/ready; printf '\n'
ss -lnt | awk '$4 ~ /:8787$/ || $4 ~ /:8000$/ {print}'
```

Expected:

```text
{"status":"ok"}
{"status":"ready"}
LISTEN ... 127.0.0.1:8000 ...
LISTEN ... 127.0.0.1:8787 ...
```

There must be exactly loopback listeners for 8000 and 8787: no `0.0.0.0`, LAN, or tailnet address. Port 8000 is the private host-loopback vLLM API and must never be passed to Tailscale Serve; only port 8787 is served in step 9. If `/health` fails, inspect gateway state/logs. If `/ready` returns 503, either the security database is not writable or vLLM is unhealthy/unreachable. Check them in that order with `. ./.env; stat -c '%a %u:%g %n' "$FOND_STATE_DIR"; df -h "$FOND_STATE_DIR"; docker compose --env-file .env logs --no-log-prefix --tail 50 gateway`, then `curl --silent --show-error --fail http://127.0.0.1:8000/health`. The gateway log is privacy-safe and must never contain request bodies. If either bind is broader than loopback, stop Compose immediately and restore the repository Compose file.

## 8. Install the deny-by-default Tailscale grant

**APPROVAL REQUIRED — this mutates tailnet policy. Do not continue without explicit approval and an admin policy review.**

The exact fragment is `deploy/dgx/tailscale-policy-fragment.hujson`:

```json
{
  "hosts": {
    "fond-iphone": "100.110.83.106",
    "fond-dgx": "100.88.14.22"
  },
  "grants": [
    {
      "src": ["fond-iphone"],
      "dst": ["fond-dgx"],
      "ip": ["tcp:443"]
    }
  ]
}
```

Copy those `hosts` entries, the one grant, and both policy tests from the fragment into the admin console policy. Remove or narrow any existing `* → *`, member-wide, user-wide, or other grant/ACL that also reaches `fond-dgx:443`; Tailscale rules are additive, so a broader grant would defeat the intended restriction. Keep unrelated SSH policy only if it does not grant TCP 443 or 8787 to other devices. Save only when the policy tests pass.

Expected policy tests: `100.110.83.106` accepts `fond-dgx:443` and denies `fond-dgx:8787`; the Mac at `100.74.58.6` denies both. A policy syntax or test failure means the fragment was merged incorrectly or an overlapping grant exists; do not weaken or delete the deny tests.

## 9. Configure private HTTPS with Tailscale Serve

Inspect current state before mutation:

```bash
tailscale version
tailscale serve status
tailscale funnel status
```

Expected: version `1.98.4`; Serve is absent or shows no existing handler for 443; Funnel is off. If Funnel is active, stop and obtain approval before disabling it. Never run `tailscale funnel` for Fond.

**APPROVAL REQUIRED — this uses sudo to persist a private Serve configuration.**

```bash
sudo tailscale serve --bg --https=443 http://127.0.0.1:8787
```

Expected output includes:

```text
Available within your tailnet:
https://spark-27d2.taild8ff28.ts.net/
|-- proxy http://127.0.0.1:8787
```

`--bg` makes Serve resume after reboot. This is private tailnet HTTPS, not Funnel. If certificate provisioning fails, verify MagicDNS and HTTPS certificates are enabled in the Tailscale DNS admin page, verify system time with `timedatectl status`, then rerun the same command. If Serve says the port or handler is already configured, inspect `tailscale serve status --json`; do not reset unrelated Serve configuration.

Verify the exact proxy and hostname:

```bash
tailscale serve status
tailscale status --json | python3 -c 'import json,sys; print(json.load(sys.stdin)["Self"]["DNSName"].rstrip("."))'
tailscale funnel status
```

Expected: HTTPS 443 proxies only to `http://127.0.0.1:8787`, hostname `spark-27d2.taild8ff28.ts.net`, and Funnel remains off. Any public Funnel URL is a stop condition: obtain approval, disable Funnel, and recheck.

## 10. Run the mock-free physical private-inference gate

The gate runs on the Mac, drives the real Release build, and inspects the live DGX over private SSH. Unlock the already-paired physical iPhone, connect it to Tailscale, and keep one non-sensitive meal photo available.

From the repository root on the **Mac**:

```bash
export FOND_DGX_SSH_TARGET='clydeedgar@spark-27d2.local'
export FOND_IPHONE_DEVICE_ID='<physical-iphone-udid>'
./deploy/dgx/accept-private-inference-release.sh
```

Use `xcrun devicectl list devices` to obtain the physical iPhone UDID. `FOND_DGX_REPO_ROOT` defaults to `fond-inference/source/deploy/dgx` under the remote account's home and may be set explicitly when the checkout lives elsewhere.

The command fails closed unless all of these are real and current:

- a signed `Release-iphoneos` app for the selected physical iPhone;
- the exact private `ANALYZER_BASE_URL` and production App Attest entitlement;
- no fixture analyzer or deterministic-capture code in the Release binary;
- healthy live FondGateway and vLLM containers whose running images match the approved local tags;
- loopback-only listeners and an exact private Tailscale Serve handler from HTTPS 443 `/` to `127.0.0.1:8787`, with no extra handlers, Services, or Funnel exposure;
- remote verifier and manifest hashes matching the trusted Mac checkout, plus the exact 26-file SHA-256 model snapshot mounted read-only into vLLM with no cache, symlink, or unmanifested files;
- unchanged security and vLLM success counters across a five-second quiescence check before the app build starts;
- an initial private-inference result plus an offline-queue/manual-entry/reconnect/retry result observed by the operator;
- the sole retained privacy-hashed App Attest installation remains the same, its counter advances by at least two, at least one fresh privacy-hashed request reservation remains visible, and the live vLLM successful-request counter advances by at least two. Request reservations expire after five minutes, so the two durable counter advances prove both accepted analyses even when the first reservation expires during the physical recovery exercise.

Expected only after every check succeeds:

```text
receipt=.../deploy/dgx/evidence/private-inference-release-<timestamp>.json
private_inference_release_acceptance=passed
```

The sanitized receipt contains privacy hashes, per-installation counters, request-expiry metadata, image IDs, and pinned configuration only. It never stores the image, prompt, model response, App Attest key ID, attestation, assertion, or request ID. No XCTest, Vitest, deterministic UI journey, readiness check, deployment contract, or direct-vLLM probe may substitute for this marker.

## 11. Routine operations

Check status and readiness:

```bash
cd "$HOME/fond-inference/source/deploy/dgx"
docker compose --env-file .env ps
curl --silent --show-error --fail http://127.0.0.1:8787/ready; printf '\n'
```

Expected: both services healthy and `{"status":"ready"}`. If not, inspect the relevant sanitized logs:

```bash
docker compose --env-file .env logs --tail=200 --no-log-prefix vllm
docker compose --env-file .env logs --tail=200 --no-log-prefix gateway
```

Expected: startup/status diagnostics only; request/response and uvicorn access logging are disabled. If a private prompt/image/response appears, stop the stack and treat it as a privacy incident.

Stop services while preserving weights and security state:

```bash
docker compose --env-file .env down
```

Expected: both host-network containers are removed; `models/` and `state/` remain. If removal fails, inspect `docker compose ps -a`; do not delete the state database.

Start after a manual stop or reboot:

```bash
docker compose --env-file .env up -d
docker compose --env-file .env ps
```

Expected: vLLM then gateway become healthy. `restart: unless-stopped` starts them automatically after reboot unless they were explicitly stopped.

Restart without deleting containers:

```bash
docker compose --env-file .env restart
docker compose --env-file .env ps
```

Expected: both return healthy. If gateway starts before vLLM is ready, its readiness remains unavailable until vLLM recovers; Compose health dependency applies on create.

## 12. Update and roll back

Routine updates must keep immutable image/model pins, leave `SECURITY_SCHEMA_VERSION` unchanged, and rerun the complete acceptance path. This restriction is deliberate: the live security database contains monotonic App Attest counters and replay reservations, so restoring an older copy would reopen a replay window. A security-schema change requires its own reviewed expand/contract migration and rollback procedure; do not feed one through this routine source/image rollback.

Before copying an approved routine update, confirm the old and new source both declare the same `SECURITY_SCHEMA_VERSION`, then create a rollback point on the DGX:

```bash
set -euo pipefail
cd "$HOME/fond-inference"
ROLLBACK_ID="$(date -u +%Y%m%dT%H%M%SZ)"
docker image inspect fond-gateway:local >/dev/null
docker tag fond-gateway:local "fond-gateway:rollback-$ROLLBACK_ID"
docker image inspect fond-vllm:0.20.0-nemotron-omni-audio >/dev/null
docker tag fond-vllm:0.20.0-nemotron-omni-audio "fond-vllm:rollback-$ROLLBACK_ID"
tar -czf "source-$ROLLBACK_ID.tar.gz" source
tar -tzf "source-$ROLLBACK_ID.tar.gz" >/dev/null
docker image inspect "fond-gateway:rollback-$ROLLBACK_ID" \
  "fond-vllm:rollback-$ROLLBACK_ID" >/dev/null
printf '%s\n' "$ROLLBACK_ID" > last-rollback
printf 'rollback_id=%s\n' "$ROLLBACK_ID"
```

Expected: one `rollback_id=<UTC timestamp>`, matching gateway and vLLM image tags, and a source archive. If either current image is absent or the security schema version changes, stop; there is nothing safe to update through this procedure.

Run the step 2 `rsync` commands from the Mac, then on DGX:

```bash
cd "$HOME/fond-inference/source/deploy/dgx"
./test/runtime-scripts.test.sh
docker compose --env-file .env build vllm gateway
docker compose --env-file .env up -d --wait --wait-timeout 900
curl --silent --show-error --fail http://127.0.0.1:8787/health; printf '\n'
curl --silent --show-error --fail http://127.0.0.1:8787/ready; printf '\n'
ss -lnt | awk '$4 ~ /:8787$/ || $4 ~ /:8000$/ {print}'
./spike-runtime.sh
```

Expected: the deterministic contract script reports `uses_test_doubles=true` and `deployment_contracts_release_eligible=false`; both services are healthy; both listeners remain host-loopback-only; and the direct model probe reports `vllm_model_compatibility=passed` plus `release_eligible=false`. Then run the Mac-hosted physical gate in step 10. Only `private_inference_release_acceptance=passed` is release acceptance. If any check fails, roll back; do not leave a partially updated stack.

Rollback to the last saved source and both runtime images:

```bash
set -euo pipefail
cd "$HOME/fond-inference"
ROLLBACK_ID="$(cat last-rollback)"
[[ -n "$ROLLBACK_ID" ]]
ARCHIVE="source-$ROLLBACK_ID.tar.gz"
RESTORE_DIR="source.restore-$ROLLBACK_ID"
PREVIOUS_SOURCE="source.pre-rollback-$(date -u +%Y%m%dT%H%M%SZ)"
tar -tzf "$ARCHIVE" >/dev/null
docker image inspect "fond-gateway:rollback-$ROLLBACK_ID" \
  "fond-vllm:rollback-$ROLLBACK_ID" >/dev/null
[[ ! -e "$RESTORE_DIR" && -d source ]]
install -d -m 700 "$RESTORE_DIR"
tar -xzf "$ARCHIVE" -C "$RESTORE_DIR"
[[ -d "$RESTORE_DIR/source/deploy/dgx" ]]
docker tag "fond-gateway:rollback-$ROLLBACK_ID" fond-gateway:local
docker tag "fond-vllm:rollback-$ROLLBACK_ID" fond-vllm:0.20.0-nemotron-omni-audio
mv source "$PREVIOUS_SOURCE"
if ! mv "$RESTORE_DIR/source" source; then
  mv "$PREVIOUS_SOURCE" source
  exit 1
fi
rmdir "$RESTORE_DIR"
cd source/deploy/dgx
docker compose --env-file .env up -d --force-recreate --wait --wait-timeout 900
curl --silent --show-error --fail http://127.0.0.1:8787/health; printf '\n'
curl --silent --show-error --fail http://127.0.0.1:8787/ready; printf '\n'
```

Expected: source and images restore, the current compatible security database remains in place, the replaced source remains at `$PREVIOUS_SOURCE`, and both services become healthy. Repeat the physical-iPhone exercise in step 10; remove `$PREVIOUS_SOURCE` only after that acceptance succeeds. If any preflight check fails, the active source remains untouched. Never fabricate a model revision or restore stale App Attest counters.

## 13. Failure index

- **Hugging Face 401/403:** use the access check in step 4; replace with a read-only token, accept terms, never add the token to runtime env.
- **Missing ARM64 image:** `docker buildx imagetools inspect vllm/vllm-openai:v0.20.0`; require ARM64 digest `871fc9...`; never emulate AMD64.
- **Model architecture error:** verify vLLM 0.20.0 digest and model revision; stop after the one compatibility smoke test fails; do not start a model tournament.
- **CUDA/GPU failure:** require `nvidia-smi` and the pinned container `torch.cuda.is_available() == True` before serving.
- **Memory exhaustion:** apply the exact 16k/0.65 adjustment in step 6; do not change model or quantization.
- **Timeout:** the gateway allows 60 seconds and the iPhone transport allows 65 seconds so a cold strict-schema request can finish; the measured cold smoke on this Spark was 27.18 seconds and the measured warm smoke was 5.08 seconds. Rerun the same smoke once to distinguish cold-cache work; persistent `MODEL_TIMEOUT` at 60 seconds is a compatibility failure requiring log review, not a reason to loosen structured output.
- **Invalid JSON:** keep strict `response_format` and semantic validation; verify pins/restart; never accept prose or loosen the schema.
- **Tailscale certificate/Serve failure:** verify MagicDNS, HTTPS certificates, system time, and `tailscale serve status`; never use Funnel.
- **Unreachable iPhone:** verify iPhone Tailscale connection/IP, `tailscale ping`, the exact device grant, local readiness, then Serve status—in that order.
