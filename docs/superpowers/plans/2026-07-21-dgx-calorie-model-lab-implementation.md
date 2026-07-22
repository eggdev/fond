# DGX Calorie Model Lab Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and run a reproducible model lab on the actual DGX Spark that installs, screens, benchmarks, and selects Fond's meal-analysis and nutrition-label models without relying on a predetermined winner.

**Architecture:** Shell tooling owns DGX host preflight, immutable model acquisition, isolated candidate lifecycle, and evidence collection. The existing Node 24/TypeScript gateway package owns benchmark contracts, fixture validation, nutrition-database normalization, deterministic calorie calculation, metrics, and promotion. One operator runbook gives Brendan a linear copy-and-run procedure with expected output and symptom-specific recovery instructions.

**Tech Stack:** NVIDIA DGX Spark GB10/ARM64, DGX OS/Ubuntu, CUDA 13, Docker with NVIDIA Container Toolkit, vLLM 0.20.0, Bash, jq, curl, Node.js 24 LTS, TypeScript 7.0.2, Effect 3.22.0, node:sqlite, Vitest 4.1.10, tsx 4.23.1, csv-parse 7.0.1, USDA FoodData Central, Nutrition5k.

## Global Constraints

- Treat `docs/superpowers/specs/2026-07-21-local-calorie-model-selection-design.md` as authoritative.
- This plan supersedes the single-model assumptions and Gemma-specific runtime spike in `docs/superpowers/plans/2026-07-21-dgx-spark-private-inference-implementation.md`; do not execute both model-selection paths.
- Candidate screening starts with Qwen3-VL 8B, Qwen3-VL 30B-A3B, Nemotron 3 Nano Omni 30B-A3B NVFP4, Gemma 4 31B NVFP4, and PaddleOCR-VL 1.6.
- No candidate is a production default until it passes the locked benchmark.
- Commercial-safe license evidence, immutable model revision, immutable runtime digest, quantization, prompts, schemas, and aggregate evaluation results are required for promotion.
- Prepared-meal production calories and macros come from versioned nutrition records and deterministic arithmetic, never generative arithmetic.
- Runtime model containers receive no Hugging Face token, public DNS, public network, hosted telemetry, or request logging.
- Images, depth data, prompts, raw model output, corrections, and nutrition results stay out of DGX logs and committed artifacts.
- One household uses serial inference; `max-num-seqs` is 1 for screening and production qualification.
- Every qualifying pipeline must stay below 30-second p95 end-to-end latency on the actual Spark.
- All thresholds freeze before the locked test run and cannot change in response to held-out results.
- Remote host mutation, package installation, model downloads, and service changes require Brendan's explicit approval immediately before execution.
- The deliverable from this plan is a selected and pinned role profile plus a verified DGX operator runbook. A follow-on implementation plan integrates that winning profile and multi-image/RGB-D capture into Fond after Task 10 produces real benchmark results.

---

## File Structure

```text
deploy/dgx/model-lab/candidates.json              Reviewed candidate identities, role capabilities, bootstrap runtime tags, and launch arguments
deploy/dgx/model-lab/models.lock.json             Generated immutable model revisions and runtime digests
deploy/dgx/model-lab/validate-candidates.mjs      Static registry/lock validator
deploy/dgx/model-lab/preflight.sh                 Read-only DGX capability and storage checks
deploy/dgx/model-lab/bootstrap-host.sh            Idempotent Ubuntu dependency setup behind --apply
deploy/dgx/model-lab/stage-probes.sh              Private probe-image validation and staging
deploy/dgx/model-lab/lock-candidates.sh           Resolves revisions/digests and writes the lock atomically
deploy/dgx/model-lab/fetch-candidate.sh            Credential-isolated snapshot acquisition
deploy/dgx/model-lab/verify-snapshot.sh           Offline model-file and hash verification
deploy/dgx/model-lab/serve-candidate.sh            Hardened, serial, loopback-only candidate runtime
deploy/dgx/model-lab/candidate-status.sh           Readiness and bounded metadata inspection
deploy/dgx/model-lab/stop-candidate.sh             Idempotent candidate shutdown
deploy/dgx/model-lab/smoke-candidate.sh            Image-dependent and schema/OCR compatibility probes
deploy/dgx/model-lab/screen-candidate.sh           Repeated latency/memory/capability screening
deploy/dgx/model-lab/screen-all.sh                 Serial candidate orchestration
deploy/dgx/model-lab/verify-isolation.sh           Runtime network, credential, privilege, and persistence assertions
deploy/dgx/model-lab/promote-screening.mjs         Validates sanitized screening summaries and selects development finalists
deploy/dgx/model-lab/CALORIE_MODEL_LAB.md          Brendan's complete DGX installation, operation, recovery, and rerun procedure
deploy/dgx/test/model-lab-scripts.test.sh          Fake-command shell contract tests
deploy/dgx/evidence/.gitkeep                       Keeps only the sanitized evidence directory
FondGateway/config/roles.selected.v1.json          Generated winning meal/label profile after locked evaluation
FondGateway/prompts/capture-assessor-v1.txt        Structured evidence-quality prompt
FondGateway/prompts/meal-interpreter-v1.txt        Food identity/preparation/assumption prompt without calorie arithmetic
FondGateway/prompts/nutrition-label-v1.txt         Visible-field-only label extraction prompt
FondGateway/src/eval/contracts.ts                  Fixture, prediction, provenance, result, and threshold schemas
FondGateway/src/eval/corpus.ts                     Private corpus loading, split isolation, and stratum coverage checks
FondGateway/src/eval/nutritionDatabase.ts          Versioned local FoodData Central search interface
FondGateway/src/eval/calculator.ts                  Deterministic per-gram nutrition and range propagation
FondGateway/src/eval/modelClient.ts                 Candidate-aware local OpenAI-compatible client
FondGateway/src/eval/metrics.ts                     Meal, label, calibration, latency, and gate calculations
FondGateway/src/eval/runDevelopment.ts              Development benchmark runner
FondGateway/src/eval/runLocked.ts                   One-shot locked benchmark runner
FondGateway/src/eval/promote.ts                     Pareto selection and immutable role-profile generation
FondGateway/src/eval/cli.ts                         validate-corpus, import-fdc, run, report, and promote commands
FondGateway/test/eval/*.test.ts                    Behavioral tests for every evaluation boundary
private/model-lab/                                  Gitignored probe images, corpora, raw outputs, and downloaded archives
```

The model lab is deliberately separate from the production gateway. Screening can fail, restart, or replace candidates without widening Fond's API or changing App Attest state.

---

### Task 1: Replace the Predetermined Model With a Validated Candidate Registry

**Files:**
- Create: `deploy/dgx/model-lab/candidates.json`
- Create: `deploy/dgx/model-lab/validate-candidates.mjs`
- Modify: `FondGateway/package.json`
- Modify: `.gitignore`
- Test: `deploy/dgx/test/model-lab-scripts.test.sh`
- Remove after migration: `deploy/dgx/spike-runtime.sh`

**Interfaces:**
- Consumes: the candidate list and role boundaries from the approved design.
- Produces: `CandidateRegistryV1`, candidate IDs `qwen3-vl-8b`, `qwen3-vl-30b-a3b`, `nemotron-omni-30b-a3b-nvfp4`, `gemma4-31b-nvfp4`, and `paddleocr-vl-1.6`, plus package commands used by every later task.

- [ ] **Step 1: Extend the fake-command shell suite with failing registry assertions**

Add tests that require five unique candidates, reject a floating runtime tag, reject a missing license URL, reject a meal candidate without structured output, and reject an OCR candidate without image support:

```bash
node "$DGX_DIR/model-lab/validate-candidates.mjs" \
  "$DGX_DIR/model-lab/candidates.json" >/dev/null
pass 'candidate registry is exact and internally consistent'

cp "$DGX_DIR/model-lab/candidates.json" "$CURRENT_TMP/candidates.json"
jq '.[0].runtimeImage = "vllm/vllm-openai:latest"' \
  "$CURRENT_TMP/candidates.json" > "$CURRENT_TMP/invalid.json"
if node "$DGX_DIR/model-lab/validate-candidates.mjs" "$CURRENT_TMP/invalid.json"; then
  fail 'registry accepted a floating runtime tag'
fi
pass 'candidate registry rejects floating runtime tags'
```

- [ ] **Step 2: Run the shell suite and observe the missing registry failure**

Run:

```bash
bash deploy/dgx/test/runtime-scripts.test.sh
```

Expected: non-zero with `missing .../model-lab/candidates.json`.

- [ ] **Step 3: Create the candidate registry with explicit role capabilities**

Use this shape for every entry:

```json
{
  "schemaVersion": 1,
  "id": "qwen3-vl-8b",
  "repository": "Qwen/Qwen3-VL-8B-Instruct",
  "roles": ["capture_assessor", "meal_interpreter", "label_baseline"],
  "license": {
    "identifier": "Apache-2.0",
    "url": "https://huggingface.co/Qwen/Qwen3-VL-8B-Instruct"
  },
  "runtimeImage": "vllm/vllm-openai:v0.20.0",
  "servedModelName": "qwen3-vl-8b",
  "quantization": "bf16",
  "structuredOutput": true,
  "maxImages": 3,
  "launchArgs": [
    "--dtype", "bfloat16",
    "--max-model-len", "4096",
    "--max-num-seqs", "1",
    "--gpu-memory-utilization", "0.75",
    "--limit-mm-per-prompt", "{\"image\":3,\"video\":0}"
  ]
}
```

Use the same vLLM tag for the other VLM candidates initially. Add `--trust-remote-code` for Nemotron and PaddleOCR; add `--quantization modelopt` for the two NVIDIA NVFP4 checkpoints; add `--no-enable-prefix-caching`, `--mm-processor-cache-gb 0`, and `--max-num-batched-tokens 16384` for PaddleOCR. Set PaddleOCR roles to `label_extractor`, structured output to false, and maximum images to one.

- [ ] **Step 4: Implement the static validator**

`validate-candidates.mjs` must parse JSON with excess-field checks, require the exact five IDs, reject duplicate repositories or served names, reject `latest`, require HTTPS license URLs, require vLLM `v0.20.0`, and enforce role-specific capabilities. Export `validateRegistry(value)` so its tests do not shell out.

```javascript
const floatingTag = /:(latest|main|nightly)$/;
if (floatingTag.test(candidate.runtimeImage)) {
  throw new Error(`${candidate.id}: floating runtime image is prohibited`);
}
if (candidate.roles.includes("meal_interpreter") && !candidate.structuredOutput) {
  throw new Error(`${candidate.id}: meal role requires structured output`);
}
```

- [ ] **Step 5: Add model-lab scripts and private-data ignores**

Add these package scripts and exact dev dependencies:

```json
{
  "scripts": {
    "eval": "tsx src/eval/cli.ts",
    "test:eval": "vitest run test/eval"
  },
  "devDependencies": {
    "tsx": "4.23.1"
  },
  "dependencies": {
    "csv-parse": "7.0.1"
  }
}
```

Preserve every existing package entry. Ignore:

```gitignore
/private/model-lab/**
!/private/model-lab/.gitkeep
/deploy/dgx/evidence/*.raw.json
/deploy/dgx/evidence/*.jpg
/deploy/dgx/evidence/*.png
/deploy/dgx/evidence/*.jsonl
```

- [ ] **Step 6: Remove the obsolete one-model spike only after the new registry tests pass**

Move all still-valid secret isolation and non-root assertions into `model-lab-scripts.test.sh`, update `runtime-scripts.test.sh` to run both suites, then remove `spike-runtime.sh`. No Gemma alias or compatibility shim remains.

- [ ] **Step 7: Run focused checks**

Run:

```bash
node deploy/dgx/model-lab/validate-candidates.mjs deploy/dgx/model-lab/candidates.json
bash deploy/dgx/test/runtime-scripts.test.sh
npm --prefix FondGateway install
npm --prefix FondGateway run typecheck
```

Expected: validator prints `PASS: 5 candidate definitions`; shell suite passes; TypeScript exits zero.

- [ ] **Step 8: Commit**

```bash
git add .gitignore deploy/dgx FondGateway/package.json FondGateway/package-lock.json
git commit -m "refactor: replace fixed DGX model with candidate registry"
```

---

### Task 2: Deliver a Read-Only DGX Preflight and Idempotent Host Bootstrap

**Files:**
- Create: `deploy/dgx/model-lab/preflight.sh`
- Create: `deploy/dgx/model-lab/bootstrap-host.sh`
- Modify: `deploy/dgx/inventory.sh`
- Test: `deploy/dgx/test/model-lab-scripts.test.sh`

**Interfaces:**
- Consumes: NVIDIA's DGX Spark CUDA 13 and Docker prerequisites.
- Produces: exact allowlisted host evidence and a host state where Docker, Compose, NVIDIA Container Toolkit, jq, curl, unzip, rsync, Node 24, and at least 500 GiB of encrypted model-lab storage are verified.

- [ ] **Step 1: Add failing tests for preflight and bootstrap safety**

Test `arch=aarch64`, CUDA toolkit major 13, successful `docker run --gpus all`, Compose v2, 128 GB-class memory, 500 GiB free space, zero or encrypted swap, encrypted model-cache filesystem, and refusal to mutate without `--apply`. Require unsupported Linux distributions to fail with a fixed remediation code.

```bash
set +e
output="$(PATH="$FAKE_BIN" bash "$DGX_DIR/model-lab/bootstrap-host.sh" 2>&1)"
status=$?
set -e
[[ $status -ne 0 ]] || fail 'bootstrap mutated without --apply'
assert_contains "$output" 'bootstrap-host: pass --apply to install missing user-space packages'
```

- [ ] **Step 2: Run tests and observe missing scripts**

Run `bash deploy/dgx/test/runtime-scripts.test.sh`.

Expected: FAIL on missing `preflight.sh`.

- [ ] **Step 3: Implement strict preflight output**

`preflight.sh` prints only these keys and exits non-zero on a failed hard gate:

```text
arch
dgx_os_version
kernel
driver_version
cuda_toolkit_version
docker_version
compose_version
nvidia_container_runtime
memory_bytes
swap_bytes
swap_encrypted
model_cache_filesystem
model_cache_encrypted
model_cache_free_bytes
node_version
preflight_ready
```

Use `docker run --rm --gpus all --network none nvidia/cuda:13.0.2-base-ubuntu24.04 nvidia-smi -L` to prove container GPU access. Do not print GPU UUIDs; convert success to `nvidia_container_runtime=true`.

- [ ] **Step 4: Implement guarded bootstrap**

`bootstrap-host.sh --apply` must source `/etc/os-release`, accept only Ubuntu 24.04-based DGX OS, install only missing user-space packages, install Node 24 from NodeSource only when Node 24 is absent, and never replace the NVIDIA driver, CUDA toolkit, Docker daemon, storage encryption, or Tailscale configuration.

```bash
[[ "${1:-}" == "--apply" ]] || die 'pass --apply to install missing user-space packages'
. /etc/os-release
[[ "$ID" == "ubuntu" && "$VERSION_ID" == "24.04" ]] || die 'unsupported OS; preserve DGX OS and follow NVIDIA recovery guidance'
sudo apt-get update
sudo apt-get install -y ca-certificates curl jq unzip rsync
```

- [ ] **Step 5: Run local fake tests and syntax checks**

```bash
bash -n deploy/dgx/model-lab/preflight.sh
bash -n deploy/dgx/model-lab/bootstrap-host.sh
bash deploy/dgx/test/runtime-scripts.test.sh
```

Expected: all checks pass without touching the workstation.

- [ ] **Step 6: Commit**

```bash
git add deploy/dgx/inventory.sh deploy/dgx/model-lab/preflight.sh deploy/dgx/model-lab/bootstrap-host.sh deploy/dgx/test/model-lab-scripts.test.sh
git commit -m "feat: add DGX model lab preflight"
```

---

### Task 3: Lock and Acquire Every Candidate Without Leaking Credentials

**Files:**
- Create: `deploy/dgx/model-lab/lock-candidates.sh`
- Create: `deploy/dgx/model-lab/fetch-candidate.sh`
- Create: `deploy/dgx/model-lab/verify-snapshot.sh`
- Create after actual DGX run: `deploy/dgx/model-lab/models.lock.json`
- Test: `deploy/dgx/test/model-lab-scripts.test.sh`

**Interfaces:**
- Consumes: `candidates.json`, mode-600 token at `~/.config/fond/hf-token`, encrypted cache root `~/.local/share/fond-model-lab/models`.
- Produces: immutable per-candidate `modelRevision`, `runtimeImageDigest`, `snapshotPath`, `snapshotSha256Manifest`, and verified read-only model snapshots.

- [ ] **Step 1: Add failing secret, revision, digest, and atomic-write tests**

Cover missing/mode-644 token, non-40-character revision, non-ARM64 runtime image, non-`sha256:` digest, interrupted lock generation, checksum mismatch, writable promoted snapshot, token appearance in arguments/environment/logs, and partial snapshot cleanup.

- [ ] **Step 2: Implement atomic lock generation**

For each registry entry, query `https://huggingface.co/api/models/<repository>` using a curl config in mode-600 tmpfs, extract `.sha`, inspect the Docker manifest with `docker buildx imagetools inspect --raw`, pull the ARM64 image, and resolve its repository digest. Write `models.lock.json.tmp`, validate it, then rename atomically.

The lock shape is:

```json
{
  "schemaVersion": 1,
  "generatedAt": "RFC3339 UTC",
  "candidates": {
    "qwen3-vl-8b": {
      "repository": "Qwen/Qwen3-VL-8B-Instruct",
      "modelRevision": "40 lowercase hexadecimal characters resolved at execution",
      "runtimeImage": "vllm/vllm-openai:v0.20.0",
      "runtimeImageDigest": "vllm/vllm-openai@sha256:64 lowercase hexadecimal characters"
    }
  }
}
```

The explanatory strings above describe generated values; the script writes actual hashes and the validator rejects non-hashes.

- [ ] **Step 3: Implement snapshot acquisition**

Reuse the already-pulled immutable vLLM image as the acquisition container. Mount the token as `/run/secrets/hf-token`, use the operator UID/GID, use a writable staging directory on encrypted storage, call `huggingface_hub.snapshot_download(repo_id, revision, local_dir, token)`, verify `config.json` and weight files, write a sorted SHA-256 manifest, remove the staged token, chmod the promoted snapshot read-only, then rename it to `<cache>/<candidate>/<revision>`.

Never pass the token as an environment variable or Docker argument.

- [ ] **Step 4: Implement offline verification**

`verify-snapshot.sh <candidate-id>` must disable network access, recompute the manifest, verify `config.json`, require at least one `.safetensors` or `.gguf` weight, prove numeric UID `10001:10001` can read every file, and prove no file is group/world writable.

- [ ] **Step 5: Run tests**

```bash
bash deploy/dgx/test/runtime-scripts.test.sh
```

Expected: secret value never appears in captured fake-command traces; lock writes are atomic; every negative case returns a fixed safe error.

- [ ] **Step 6: Commit tooling; commit the generated lock only after Task 10 runs it on the Spark**

```bash
git add deploy/dgx/model-lab/lock-candidates.sh deploy/dgx/model-lab/fetch-candidate.sh deploy/dgx/model-lab/verify-snapshot.sh deploy/dgx/test/model-lab-scripts.test.sh
git commit -m "feat: add immutable DGX model acquisition"
```

---

### Task 4: Run One Hardened Candidate at a Time

**Files:**
- Create: `deploy/dgx/model-lab/serve-candidate.sh`
- Create: `deploy/dgx/model-lab/candidate-status.sh`
- Create: `deploy/dgx/model-lab/stop-candidate.sh`
- Create: `deploy/dgx/model-lab/verify-isolation.sh`
- Test: `deploy/dgx/test/model-lab-scripts.test.sh`

**Interfaces:**
- Consumes: one validated candidate and immutable lock entry.
- Produces: loopback OpenAI-compatible endpoint `http://127.0.0.1:18000/v1`, one active container named `fond-model-lab-<candidate>`, and sanitized status fields only.

- [ ] **Step 1: Add failing lifecycle and hardening tests**

Require exactly one active candidate, internal Docker network, loopback-only publication, numeric non-root UID, read-only root, memory-backed `/tmp`, all capabilities dropped, `no-new-privileges`, offline Hugging Face settings, read-only snapshot, no token mounts, one image limit from the registry, `max-num-seqs=1`, bounded context, and idempotent stop.

- [ ] **Step 2: Implement candidate launch**

Build the Docker argument array from validated JSON rather than `eval`. Create an internal network, mount the exact locked snapshot at `/models/current:ro`, and run:

```bash
docker run --detach --rm \
  --name "fond-model-lab-$candidate_id" \
  --network "$network_name" \
  --dns 127.0.0.1 \
  --user 10001:10001 \
  --read-only \
  --tmpfs /tmp:rw,noexec,nosuid,nodev,size=2g \
  --security-opt no-new-privileges \
  --cap-drop ALL \
  --gpus all \
  --mount "type=bind,src=$snapshot,dst=/models/current,readonly" \
  --env HF_HUB_OFFLINE=1 \
  --env TRANSFORMERS_OFFLINE=1 \
  --env HF_HUB_DISABLE_TELEMETRY=1 \
  --env DO_NOT_TRACK=1 \
  --publish 127.0.0.1:18000:8000 \
  "$runtime_digest" \
  --model /models/current \
  --served-model-name "$served_name" \
  "${launch_args[@]}"
```

Append the current vLLM request-logging disable flag verified against vLLM 0.20.0 help output. Persist neither request nor response bodies.

- [ ] **Step 3: Implement bounded readiness and status**

Poll `/health` for at most 15 minutes. `candidate-status.sh` returns only candidate ID, container state, readiness boolean, startup seconds, current unified-memory MiB, and loopback port. It must not print container environment, mounts containing user paths, model output, or Docker inspect JSON.

- [ ] **Step 4: Implement shutdown and isolation verification**

`stop-candidate.sh` sends TERM, waits 30 seconds, force-removes only the named model-lab container if required, and removes its internal network. `verify-isolation.sh` proves no `0.0.0.0`/LAN publication, no public DNS from the container, no credential mount or environment, no privileged mode, no writable model mount, and no second model-lab container.

- [ ] **Step 5: Run tests and commit**

```bash
bash deploy/dgx/test/runtime-scripts.test.sh
git add deploy/dgx/model-lab deploy/dgx/test/model-lab-scripts.test.sh
git commit -m "feat: add isolated DGX candidate lifecycle"
```

---

### Task 5: Prove Image Dependence, Structured Output, OCR, Memory, and Latency

**Files:**
- Create: `deploy/dgx/model-lab/stage-probes.sh`
- Create: `deploy/dgx/model-lab/smoke-candidate.sh`
- Create: `deploy/dgx/model-lab/screen-candidate.sh`
- Create: `deploy/dgx/model-lab/screen-all.sh`
- Create: `deploy/dgx/model-lab/promote-screening.mjs`
- Test: `deploy/dgx/test/model-lab-scripts.test.sh`

**Interfaces:**
- Consumes: three private probe JPEGs at `~/.config/fond/model-lab/meal-a.jpg`, `meal-b.jpg`, and `nutrition-label.jpg`.
- Produces: private raw responses in tmpfs, sanitized screening summaries under `deploy/dgx/evidence/screening-<candidate>.json`, and exactly two meal plus two label development finalists.

- [ ] **Step 1: Add failing probe and screening tests**

Cover non-JPEG input, image over 4 MiB, identical meal/control outputs, malformed structured JSON, extra keys, PaddleOCR empty output, five warm requests, p95 over 30 seconds, startup over 15 minutes, memory below zero or above the preflight budget, response content leaking into summaries, and finalist selection with a failed hard gate.

- [ ] **Step 2: Implement private probe staging**

Validate mode 600, JPEG magic, decoded size, and distinct SHA-256 hashes. Copy probes to mode-700 tmpfs only during a request. Print booleans and byte counts, never hashes or paths.

- [ ] **Step 3: Implement meal compatibility probes**

Send each meal-capable candidate the same bounded candidate schema through `response_format.type=json_schema`. The schema permits visible components, preparation assumptions, mass range, confidence, and clarification codes; it excludes calories and macros. Run the two meal images and require materially different component output so a text-only or ignored-image path fails.

- [ ] **Step 4: Implement label compatibility probes**

For PaddleOCR, send `OCR:` and validate non-empty text without requiring JSON-schema support. For general VLM label baselines, request a strict visible-field schema with nullable serving size, calories, protein, carbohydrate, and fat. Reject unsupported prose or invented non-null values on the intentionally unreadable probe crop.

- [ ] **Step 5: Implement repeated screening**

For each candidate, record cold start and ten warm requests. Calculate p50/p95 with nearest-rank percentile, sample unified memory before/after each request, and record only:

```json
{
  "candidateId": "qwen3-vl-8b",
  "compatible": true,
  "schemaConformant": true,
  "imageDependent": true,
  "ocrNonEmpty": null,
  "startupSeconds": 0,
  "p50Milliseconds": 0,
  "p95Milliseconds": 0,
  "peakUnifiedMemoryMiB": 0,
  "isolationVerified": true,
  "failureCode": null
}
```

Actual numeric values replace zeros at runtime. No food, prompt, image hash, token count, or generated text enters the summary.

- [ ] **Step 6: Implement serial orchestration and finalist validation**

`screen-all.sh` must fetch, verify, start, smoke, screen, isolate-check, and stop one candidate before touching the next. A trap always stops the active candidate. `promote-screening.mjs` rejects missing candidates, hard-gate failures, and p95 above 30 seconds; it writes finalist IDs only after all summaries validate.

- [ ] **Step 7: Run fake tests and commit**

```bash
bash deploy/dgx/test/runtime-scripts.test.sh
git add deploy/dgx/model-lab deploy/dgx/test/model-lab-scripts.test.sh
git commit -m "feat: add DGX candidate screening"
```

---

### Task 6: Define Private Evaluation Corpora and Prove Split Isolation

**Files:**
- Create: `FondGateway/src/eval/contracts.ts`
- Create: `FondGateway/src/eval/corpus.ts`
- Create: `FondGateway/src/eval/cli.ts`
- Create: `FondGateway/test/eval/contracts.test.ts`
- Create: `FondGateway/test/eval/corpus.test.ts`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: private files under `private/model-lab/corpora/{development,locked}`.
- Produces: `MealFixtureV1`, `LabelFixtureV1`, exact development minimums of 100+100, exact locked minimums of 200+200, disjoint content hashes, and required stratum coverage.

- [ ] **Step 1: Write failing contract and split tests**

Create temporary fixture manifests that cover valid meals, labels, duplicate content across splits, missing authoritative ground truth, missing RGB-D stratum, and a locked fixture marked prompt-visible. Assertions must inspect typed error codes rather than error prose.

- [ ] **Step 2: Run focused tests and observe missing modules**

```bash
npm --prefix FondGateway run test:eval -- contracts.test.ts corpus.test.ts
```

Expected: FAIL because `src/eval/contracts.ts` does not exist.

- [ ] **Step 3: Define exact fixture contracts**

Meal fixtures include ID, split, evidence files, evidence mode, ground-truth method, components with grams and FoodData Central IDs, preparation tags, total calories/macros, ambiguity expectation, and strata. Label fixtures include source image, exact visible fields, unreadable fields, and strata. Paths must be relative to the private corpus root; excess keys are rejected.

- [ ] **Step 4: Implement corpus validation**

Hash every evidence file, reject any hash crossing development/locked splits, require unique IDs, enforce counts and required strata, reject non-finite/negative ground truth, and reject any locked manifest carrying `promptVisible: true`.

- [ ] **Step 5: Add corpus preparation commands**

`tsx src/eval/cli.ts validate-corpus --root ../../private/model-lab/corpora --split development` prints only counts and stratum counts. `--split locked --seal` writes a mode-600 `locked.seal.json` containing manifest hash and evidence Merkle root; later locked runs refuse any mismatch.

- [ ] **Step 6: Run tests and commit**

```bash
npm --prefix FondGateway run test:eval
npm --prefix FondGateway run typecheck
git add .gitignore FondGateway/src/eval FondGateway/test/eval FondGateway/package.json FondGateway/package-lock.json
git commit -m "feat: define private calorie evaluation corpora"
```

---

### Task 7: Build the Versioned USDA Database and Deterministic Calculator

**Files:**
- Create: `FondGateway/config/food-data-central.v1.json`
- Create: `FondGateway/src/eval/nutritionDatabase.ts`
- Create: `FondGateway/src/eval/calculator.ts`
- Create: `FondGateway/test/eval/nutritionDatabase.test.ts`
- Create: `FondGateway/test/eval/calculator.test.ts`
- Modify: `FondGateway/src/eval/cli.ts`

**Interfaces:**
- Consumes: Foundation Foods April 2026 CSV, SR Legacy April 2018 CSV, their exact USDA URLs, generated SHA-256 values, and authoritative nutrient IDs.
- Produces: SQLite tables `foods`, `nutrients_per_100g`, `aliases`, `source_versions`; `searchFoods(query, preparation): Effect<ReadonlyArray<FoodCandidate>>`; and `calculateNutrition(components): Effect<CalculatedNutrition>`.

- [ ] **Step 1: Write failing import, resolution, arithmetic, and range tests**

Test quoted CSV fields, duplicate FDC IDs, energy kcal versus kJ, missing nutrient rows, exact preparation filtering, explicit ambiguity, per-100g conversion, multiple-component summation, range propagation, label serving multiplication, and refusal to infer a missing database match.

Use a deterministic example: 150 g of a 200 kcal/100 g food equals 300 kcal; 100–150 g yields 200–300 kcal.

- [ ] **Step 2: Run tests and verify failure**

```bash
npm --prefix FondGateway run test:eval -- nutritionDatabase.test.ts calculator.test.ts
```

Expected: missing-module failures.

- [ ] **Step 3: Lock official USDA inputs**

Configure these exact public-domain sources:

```json
{
  "schemaVersion": 1,
  "sources": [
    {
      "kind": "foundation",
      "release": "2026-04-30",
      "url": "https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_foundation_food_csv_2026-04-30.zip"
    },
    {
      "kind": "sr_legacy",
      "release": "2018-04",
      "url": "https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip"
    }
  ],
  "licenseUrl": "https://fdc.nal.usda.gov/license/"
}
```

The import command downloads to private storage, computes SHA-256, records the actual hashes in SQLite `source_versions`, and refuses a changed archive unless a reviewed config version is created.

- [ ] **Step 4: Implement normalized import and search**

Use `csv-parse/sync`, Node `node:sqlite`, one transaction, exact energy/protein/carbohydrate/fat nutrient mappings, normalized lowercase Unicode search text, and explicit preparation tags. Store nutrients per 100 g. Search returns candidates with FDC ID, description, data type, preparation, and nutrient values; it never silently picks among equal candidates.

- [ ] **Step 5: Implement deterministic range calculation**

Calculate component endpoints independently, sum lower and upper endpoints, preserve database IDs and versions, and reject non-finite, negative, reversed, or missing ranges. Do not call a model from this module.

- [ ] **Step 6: Run tests and commit**

```bash
npm --prefix FondGateway run test:eval -- nutritionDatabase.test.ts calculator.test.ts
npm --prefix FondGateway run typecheck
git add FondGateway/config/food-data-central.v1.json FondGateway/src/eval FondGateway/test/eval
git commit -m "feat: add deterministic local nutrition calculation"
```

---

### Task 8: Implement Candidate Prompts, Model Calls, and Development Benchmarking

**Files:**
- Create: `FondGateway/prompts/capture-assessor-v1.txt`
- Create: `FondGateway/prompts/meal-interpreter-v1.txt`
- Create: `FondGateway/prompts/nutrition-label-v1.txt`
- Create: `FondGateway/src/eval/modelClient.ts`
- Create: `FondGateway/src/eval/runDevelopment.ts`
- Create: `FondGateway/test/eval/modelClient.test.ts`
- Create: `FondGateway/test/eval/runDevelopment.test.ts`
- Modify: `FondGateway/src/eval/cli.ts`

**Interfaces:**
- Consumes: finalist candidate endpoint, validated development corpus, and nutrition database.
- Produces: direct-generation baseline, database-backed VLM path, dedicated portion challenger path, OCR specialist path, simple average-serving baseline, and private `PredictionV1` JSONL.

- [ ] **Step 1: Write failing request and orchestration tests**

Prove one to three images are sent in manifest order; meal schema excludes calories/macros; temperature and sampling are fixed per candidate profile; body and response caps apply; timeouts map to stable codes; raw output stays private; invalid JSON is rejected; OCR fields preserve decimal and unit text; and all required baseline variants run for every fixture.

- [ ] **Step 2: Write bounded prompts**

The meal prompt must explicitly distinguish visible evidence from assumptions, return component identity alternatives and mass ranges, ask only enumerated clarification codes, and omit calorie arithmetic. The label prompt must return `null` for unreadable fields and prohibit completion from prior knowledge. The capture prompt returns one action at most.

- [ ] **Step 3: Implement the local client**

Use Effect Platform `HttpClient`, endpoint `http://127.0.0.1:18000/v1/chat/completions`, one request at a time, a 64 KiB response cap, candidate-specific served name, JSON Schema `response_format` where supported, and strict semantic decoding after generation.

- [ ] **Step 4: Implement development orchestration**

For each finalist, run every development fixture through applicable variants, immediately append raw predictions to a mode-600 private JSONL file, and update a separate aggregate accumulator. Resume only when candidate/profile/corpus/database hashes match; otherwise start a new run ID.

- [ ] **Step 5: Run tests and commit**

```bash
npm --prefix FondGateway run test:eval -- modelClient.test.ts runDevelopment.test.ts
npm --prefix FondGateway run typecheck
git add FondGateway/prompts FondGateway/src/eval FondGateway/test/eval
git commit -m "feat: add local calorie development benchmark"
```

---

### Task 9: Calculate Gates, Lock the Final Evaluation, and Promote Winners

**Files:**
- Create: `FondGateway/src/eval/metrics.ts`
- Create: `FondGateway/src/eval/runLocked.ts`
- Create: `FondGateway/src/eval/promote.ts`
- Create: `FondGateway/test/eval/metrics.test.ts`
- Create: `FondGateway/test/eval/runLocked.test.ts`
- Create: `FondGateway/test/eval/promote.test.ts`
- Create after actual benchmark: `FondGateway/config/roles.selected.v1.json`
- Modify: `FondGateway/src/eval/cli.ts`

**Interfaces:**
- Consumes: frozen finalists, prompt/schema hashes, sealed locked corpus, private predictions, latency samples, and frozen thresholds.
- Produces: meal/label metrics, gate decisions, Pareto comparison, selected role profile, and sanitized report JSON.

- [ ] **Step 1: Write failing metric tests with hand-calculated expectations**

Cover component precision/recall/F1, mass MAE/MAPE, calorie MAE/median APE/p90, macro errors, nearest-rank percentiles, interval coverage/width, correction burden, abstention recall, exact label field/unit accuracy, confidently wrong meal rate, confidently wrong label rate, and all invariant gates.

- [ ] **Step 2: Implement pure deterministic metrics**

Sort explicitly, define zero-denominator behavior, aggregate by stratum and overall, and retain numerator/denominator counts. A gate result contains `pass`, measured value, comparator, threshold, and contributing count.

- [ ] **Step 3: Implement one-shot locked execution**

Require the locked seal, exact frozen config hash, no prior completed run for that seal/profile combination, and explicit `--confirm-locked-run`. Write a start record before inference and a completion record after all finalists finish so a crash is distinguishable from a reusable result. An interrupted run restarts under a new run ID; it does not merge partial metrics.

- [ ] **Step 4: Implement Pareto selection and profile generation**

Reject every candidate failing an invariant gate. Among survivors, remove candidates dominated on primary accuracy and p95 latency. Prefer lower peak memory, then smaller stored weights, when quality is statistically indistinguishable under the frozen comparison rule. Generate exact model revision, runtime digest, quantization, prompt/schema hashes, database version, calculator version, and thresholds in `roles.selected.v1.json`.

- [ ] **Step 5: Run tests and commit code**

```bash
npm --prefix FondGateway run test:eval
npm --prefix FondGateway run typecheck
git add FondGateway/src/eval FondGateway/test/eval
git commit -m "feat: add locked calorie model promotion gates"
```

The generated selected-role file is committed only after Task 10 completes the real benchmark.

---

### Task 10: Write and Validate Brendan's Complete DGX Operator Runbook

**Files:**
- Create: `deploy/dgx/model-lab/CALORIE_MODEL_LAB.md`
- Modify: `deploy/dgx/test/model-lab-scripts.test.sh`

**Interfaces:**
- Consumes: every command and failure contract from Tasks 1–9.
- Produces: a linear, copyable DGX procedure that a clean operator session can execute without inferred steps.

- [ ] **Step 1: Add a runbook completeness test**

Require sections for workstation sync, preflight, guarded bootstrap, token staging, probe staging, lock generation, all five model downloads, per-model start/status/smoke/stop, all-model screening, corpus validation, USDA import, development benchmark, frozen thresholds, locked benchmark, promotion, reboot recovery, update procedure, uninstall, and troubleshooting. Require every referenced script to exist and be executable.

- [ ] **Step 2: Write the workstation-to-Spark setup exactly**

The runbook begins with:

```bash
cd ~/dev/fond
ssh dgx-spark 'mkdir -p ~/src/fond'
rsync -az \
  --exclude .git \
  --exclude .worktrees \
  --exclude .serena \
  --exclude private/model-lab \
  ./ dgx-spark:~/src/fond/
ssh -t dgx-spark 'cd ~/src/fond && ./deploy/dgx/model-lab/preflight.sh'
```

Document every expected key and state that `preflight_ready=true` is required. If false, stop at the printed fixed error code; do not continue to model downloads.

- [ ] **Step 3: Write guarded host bootstrap and token setup exactly**

```bash
ssh -t dgx-spark 'cd ~/src/fond && ./deploy/dgx/model-lab/bootstrap-host.sh --apply'
read -rsp 'Hugging Face read token: ' HF_TOKEN; printf '\n'
printf '%s' "$HF_TOKEN" | ssh dgx-spark \
  'install -d -m 700 ~/.config/fond && umask 077 && cat > ~/.config/fond/hf-token'
unset HF_TOKEN
ssh dgx-spark 'test "$(stat -c %a ~/.config/fond/hf-token)" = 600'
```

Explain that gated repositories must be accepted in the same Hugging Face account before locking/downloading. The token needs read access only.

- [ ] **Step 4: Write private probe staging exactly**

Use three operator-owned sanitized JPEGs and this command:

```bash
scp meal-a.jpg meal-b.jpg nutrition-label.jpg dgx-spark:/tmp/
ssh -t dgx-spark 'cd ~/src/fond && ./deploy/dgx/model-lab/stage-probes.sh /tmp/meal-a.jpg /tmp/meal-b.jpg /tmp/nutrition-label.jpg && rm -f /tmp/meal-a.jpg /tmp/meal-b.jpg /tmp/nutrition-label.jpg'
```

Expected: `probe_set_ready=true`, three bounded JPEGs, mode 600, distinct content. The script must reject faces, EXIF GPS, and files above 4 MiB; the runbook explains how to re-export without metadata using Fond's existing image processor rather than installing an ad hoc image service.

- [ ] **Step 5: Write lock, fetch, verify, and screening commands exactly**

```bash
ssh -t dgx-spark 'cd ~/src/fond && ./deploy/dgx/model-lab/lock-candidates.sh'
for candidate in \
  qwen3-vl-8b \
  qwen3-vl-30b-a3b \
  nemotron-omni-30b-a3b-nvfp4 \
  gemma4-31b-nvfp4 \
  paddleocr-vl-1.6; do
  ssh -t dgx-spark "cd ~/src/fond && ./deploy/dgx/model-lab/fetch-candidate.sh $candidate && ./deploy/dgx/model-lab/verify-snapshot.sh $candidate"
done
ssh -t dgx-spark 'cd ~/src/fond && ./deploy/dgx/model-lab/screen-all.sh'
```

Expected: each candidate ends stopped, raw responses are absent from disk, and each sanitized summary has compatibility, schema/OCR, image-dependence, latency, memory, and isolation fields.

- [ ] **Step 6: Write manual per-candidate diagnosis commands exactly**

```bash
CANDIDATE=qwen3-vl-8b
ssh -t dgx-spark "cd ~/src/fond && ./deploy/dgx/model-lab/serve-candidate.sh $CANDIDATE"
ssh dgx-spark 'cd ~/src/fond && ./deploy/dgx/model-lab/candidate-status.sh'
ssh -t dgx-spark "cd ~/src/fond && ./deploy/dgx/model-lab/smoke-candidate.sh $CANDIDATE"
ssh -t dgx-spark 'cd ~/src/fond && ./deploy/dgx/model-lab/verify-isolation.sh'
ssh -t dgx-spark "cd ~/src/fond && ./deploy/dgx/model-lab/stop-candidate.sh $CANDIDATE"
```

State that these are diagnostic commands, not an alternative production configuration.

- [ ] **Step 7: Write corpus, USDA, development, locked, and promotion commands exactly**

```bash
ssh -t dgx-spark 'cd ~/src/fond && bash -s' <<'DGX_MODEL_LAB'
npm --prefix FondGateway ci
npm --prefix FondGateway run eval -- validate-corpus --root ../private/model-lab/corpora --split development
npm --prefix FondGateway run eval -- import-fdc --config config/food-data-central.v1.json --database ../private/model-lab/food-data-central.sqlite
npm --prefix FondGateway run eval -- run-development --root ../private/model-lab/corpora --database ../private/model-lab/food-data-central.sqlite
npm --prefix FondGateway run eval -- freeze --root ../private/model-lab/corpora
npm --prefix FondGateway run eval -- validate-corpus --root ../private/model-lab/corpora --split locked --seal
npm --prefix FondGateway run eval -- run-locked --root ../private/model-lab/corpora --database ../private/model-lab/food-data-central.sqlite --confirm-locked-run
npm --prefix FondGateway run eval -- promote --locked-run ../private/model-lab/runs/locked/latest.json
DGX_MODEL_LAB
```

The runbook states the exact required counts, lists all invariant gates, and warns that locked thresholds cannot be edited after `freeze`.

- [ ] **Step 8: Add symptom-specific troubleshooting**

Include this decision table:

| Symptom | Check | Required action |
|---|---|---|
| `preflight_ready=false` | fixed preflight code | Correct only that host prerequisite; rerun preflight |
| No ARM64 manifest | `lock-candidates.sh` failure | Mark candidate incompatible; do not use emulation |
| Hugging Face 401/403 | gated terms and token mode/account | Accept terms, replace read-only token, rerun acquisition |
| Snapshot checksum mismatch | `verify-snapshot.sh` | Delete only that staged snapshot and reacquire exact revision |
| GPU unavailable in container | NVIDIA Container Toolkit probe | Repair DGX-supported toolkit; do not run privileged/root |
| Unknown model architecture | vLLM 0.20.0 startup output | Mark incompatible unless an official candidate-specific ARM64 runtime is reviewed and pinned |
| CUDA/unified-memory exhaustion | peak memory and host free memory | Stop candidate; reduce only frozen context/image/concurrency bounds, then restart screening from Gate A |
| p95 above 30 seconds | sanitized screening summary | Eliminate candidate; do not hide the slow stratum |
| Structured output rejected | smoke result | Eliminate from meal role; it may remain an OCR text baseline only if registered for that role |
| PaddleOCR empty/misaligned text | label probe and crop quality | Restage label probe, then eliminate if the validated probe still fails |
| Runtime egress succeeds | `verify-isolation.sh` | Stop immediately; fix network before any private image runs |
| Locked seal mismatch | corpus validator | Restore the sealed corpus or create a newly reviewed test-set version; never reseal silently |
| No pipeline passes gates | promotion report | Keep feature in development; collect better evidence or add a reviewed challenger |

- [ ] **Step 9: Add reboot, update, rollback, and uninstall procedures**

Reboot verification must rerun preflight, snapshot verification, one selected-role smoke, and isolation checks. Updates create a new candidate/lock/profile version and rerun all gates. Rollback selects the prior immutable role profile without changing its database or prompt hashes. Uninstall stops model-lab containers, removes only `fond-model-lab-*` networks, and requires an explicit typed confirmation before deleting model caches or private corpora.

- [ ] **Step 10: Run documentation contract tests and commit**

```bash
bash deploy/dgx/test/runtime-scripts.test.sh
git add deploy/dgx/model-lab/CALORIE_MODEL_LAB.md deploy/dgx/test/model-lab-scripts.test.sh
git commit -m "docs: add complete DGX calorie model runbook"
```

---

### Task 11: Execute the Full Model Lab on the Actual Spark and Freeze the Winner

**Files:**
- Generate: `deploy/dgx/model-lab/models.lock.json`
- Generate: `deploy/dgx/evidence/screening-*.json`
- Generate: `deploy/dgx/evidence/model-selection-summary.json`
- Generate: `FondGateway/config/roles.selected.v1.json`
- Create: `docs/research/2026-07-21-dgx-calorie-model-selection-results.md`

**Interfaces:**
- Consumes: implemented tooling, private development/locked corpora, Brendan's approval for remote mutation/downloads, and the operator runbook.
- Produces: observed proof that the Spark can install and run the required models, real aggregate benchmark results, immutable selected meal/label profiles, and a reproducible next-step boundary for Fond integration.

- [ ] **Step 1: Obtain explicit approval and run preflight before mutation**

Run the workstation sync and read-only preflight from Task 10. Record only allowlisted output. Stop unless `preflight_ready=true`, storage is encrypted, and at least 500 GiB is free.

- [ ] **Step 2: Run guarded bootstrap and re-run preflight**

Expected: bootstrap reports either already satisfied or installed user-space packages; the second preflight remains green. Do not modify NVIDIA drivers, CUDA, Docker daemon configuration, disk layout, or Tailscale in this task.

- [ ] **Step 3: Lock, acquire, and verify all five candidates**

Run the exact Task 10 commands. After each acquisition, verify the snapshot offline and record its aggregate size. A failed candidate is recorded with a stable failure code; do not substitute a different checkpoint under the same ID.

- [ ] **Step 4: Run candidate screening serially**

Expected: no concurrent heavyweight candidates, every container stopped after its run, no runtime egress, and sanitized summaries for all five candidates. Reproduce any failure once with the manual diagnosis sequence before classifying it.

- [ ] **Step 5: Build and validate development data and FoodData Central**

Require 100 prepared meals, 100 labels, documented ground truth, all required strata, and no development/locked hash overlap. Import the April 2026 Foundation and April 2018 SR Legacy datasets and record actual archive hashes.

- [ ] **Step 6: Run development benchmarking and freeze finalists**

Run every required baseline and database-backed variant. Select exactly two meal and two label finalists using the development results. Freeze prompts, schemas, database, calculator, thresholds, and candidate revisions before opening the locked set.

- [ ] **Step 7: Seal and run the locked benchmark once**

Require 200 prepared meals and 200 labels. Run with `--confirm-locked-run`, preserve private raw predictions, and produce sanitized aggregate metrics with numerator/denominator counts by stratum.

- [ ] **Step 8: Promote only passing winners**

Generate `roles.selected.v1.json`. If no pipeline passes, generate a failing selection report and stop; do not create a production role profile.

- [ ] **Step 9: Run the operator procedure from a fresh SSH session**

Close existing SSH sessions, reopen one clean session, and follow `CALORIE_MODEL_LAB.md` without shell history assumptions. Verify selected meal and label models start, smoke, stop, survive a host reboot, and restore from immutable cache. Record every runbook correction required; update the runbook and rerun the affected step until no undocumented action remains.

- [ ] **Step 10: Inspect privacy surfaces**

Inspect shell history, journal, Docker logs, container metadata, model cache, evidence directory, tmpfs cleanup, swap, core-dump paths, and committed files. Prove no probe image, prompt, raw output, nutrition result, token, or private path escaped its approved private surface.

- [ ] **Step 11: Write the observed results report**

Document exact hardware/software versions, candidate revisions, runtime digests, quantizations, compatibility results, aggregate metrics, eliminated candidates and reasons, chosen roles, memory/latency results, corpus counts, FoodData Central versions, privacy checks, and the exact next production-integration inputs. Link the official model cards and DGX/vLLM sources.

- [ ] **Step 12: Run final checks and commit only sanitized artifacts**

```bash
node deploy/dgx/model-lab/validate-candidates.mjs deploy/dgx/model-lab/candidates.json deploy/dgx/model-lab/models.lock.json
bash deploy/dgx/test/runtime-scripts.test.sh
npm --prefix FondGateway run test:eval
npm --prefix FondGateway run typecheck
```

Expected: all pass; selected profile exists only if every frozen gate passed.

```bash
git add \
  deploy/dgx/model-lab/models.lock.json \
  deploy/dgx/evidence/screening-*.json \
  deploy/dgx/evidence/model-selection-summary.json \
  FondGateway/config/roles.selected.v1.json \
  docs/research/2026-07-21-dgx-calorie-model-selection-results.md
git commit -m "feat: select DGX calorie analysis models"
```

Before committing, verify every staged artifact is sanitized and contains no image, prompt, generated text, correction, identity, token, or personal filesystem path.

---

## Plan Completion Boundary

This plan ends only when the actual Spark has run the five-candidate screening and locked evaluation, the operator runbook has been executed from a clean session without undocumented steps, and a passing immutable role profile has been generated. The next plan consumes the observed winning profile to update Fond's request contract for multi-image/RGB-D evidence, wire the deterministic nutrition resolver into the production gateway, and complete the signed physical-iPhone flow. Planning that integration before the winner and its measured runtime contract exist would reintroduce the unvalidated assumptions this model lab is designed to remove.
