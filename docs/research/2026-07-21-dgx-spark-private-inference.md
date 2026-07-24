# DGX Spark private inference research

**Date:** 2026-07-21  
**Scope:** Replace Fond's Cloudflare/OpenAI meal-photo path with a private multimodal inference service running on one NVIDIA DGX Spark and reachable from the iPhone only through the shared Tailscale tailnet.

## Executive conclusion

Use a two-service appliance on the DGX Spark:

1. **Fond Gateway** terminates Fond's existing narrow HTTP contract, validates App Attest, rate limits installations, rejects replay, selects a role profile, enforces request and response schemas, and stores only anonymous security state in local SQLite.
2. **vLLM** runs `nvidia/Gemma-4-31B-IT-NVFP4` on a private Docker network. It is not bound to a host or tailnet port.
3. **Tailscale Serve** exposes only the gateway's loopback port as trusted HTTPS on the Spark's private `*.ts.net` hostname. Tailscale Funnel and public ingress are forbidden.

Gemma initially handles both Fond roles—`meal` and `nutrition_label`. The gateway keeps their model, prompt, decoding, timeout, and evaluation profiles independent so a role can move to Qwen3-VL, Nemotron Omni, or a document model later without changing the iPhone contract.

This is preferable to direct iPhone-to-vLLM access. A narrow gateway preserves App Attest, request replay protection, a strict versioned response, privacy-safe errors, and future model routing while preventing any tailnet client from reaching a general-purpose model API. The approved design refines the current response to `MealAnalysisV2`: the shape remains the same, but the gateway—not the model—authors schema version 2 and immutable local-model provenance.

## Existing Fond boundary

Fond already sends only:

- one JPEG capped at 4 MiB;
- capture mode (`meal` or `nutrition_label`);
- an optional bounded hint;
- an anonymous request identifier;
- an App Attest assertion bound to the exact canonical request.

It does not send HealthKit history, weight, goals, prior meals, exports, analytics, or user identity. Images remain local when the endpoint is unavailable, the queue retries, and manual entry remains available. AI output is only a candidate; consumed-serving multiplication, calorie targets, calibration, and persistence decisions remain deterministic and local.

The private architecture keeps that boundary and replaces only the remote execution platform and model client.

## DGX Spark platform facts

The DGX Spark uses the GB10 Grace Blackwell Superchip, an ARM64 CPU, Blackwell GPU, and 128 GB coherent LPDDR5x unified memory with 273 GB/s bandwidth. NVIDIA documents CUDA architecture `sm_121a` and provides Spark-specific ARM64 playbooks and containers. Unified memory makes 31B-class models practical, but the OS, display reserve, vision encoder, KV cache, CUDA workspaces, and concurrent services still share the same 128 GB. Explicit per-service memory budgets are required.

The system is bandwidth-constrained relative to large datacenter GPUs. A quantized 31B model is a sensible quality-first starting point for a single user, but measured image-to-JSON latency—not parameter count or generic tokens/second—must decide whether it meets the p95 30-second goal.

## Runtime comparison

| Runtime | Spark support | Multimodal and structured output | Fit for Fond |
|---|---|---|---|
| **vLLM** | NVIDIA publishes an ARM64/CUDA 13 Spark playbook and model matrix | OpenAI-compatible chat API; image inputs; xgrammar/llguidance JSON-schema constrained decoding | **Recommended.** Lowest-risk combination of Spark support, Gemma support, strict JSON, and future model flexibility |
| TensorRT-LLM | Explicitly lists DGX Spark hardware and broad VLM architecture support | OpenAI-compatible server and guided decoding; image-plus-guided-output combination still requires a spike | Performance optimization path if vLLM misses latency, not first deployment |
| SGLang | CUDA 13 ARM64 container documented for Spark | Strong structured output, narrower NVIDIA-validated VLM list | No advantage for the selected Gemma-first deployment |
| llama.cpp | NVIDIA documents a native `sm_121a` build | OpenAI-compatible server and grammar constraints; VLM support depends on GGUF/mmproj availability | Lightweight alternative, but less validated for the selected NVIDIA NVFP4 checkpoint |
| NIM | DGX Spark NIM profiles exist for text models | A Spark-validated Gemma 4 vision NIM was not confirmed | Excluded until NVIDIA publishes a verified VLM profile for this exact path |

Use a pinned `vllm/vllm-openai:gemma4-cu130` or NVIDIA-recommended compatible image only after an ARM64 image-manifest and image-request smoke test on the actual Spark. Pin the container digest, model revision, and Model Optimizer version after validation; do not deploy floating tags.

## Initial model: Gemma 4 31B IT NVFP4

The selected starting checkpoint is `nvidia/Gemma-4-31B-IT-NVFP4`:

- 30.7B dense parameters;
- image and text input, text output;
- variable image aspect ratios and visual token budgets;
- 256K context, though Fond should configure a much smaller request limit;
- Apache 2.0 terms through the underlying Gemma 4 release;
- Model Optimizer NVFP4 quantization and vLLM runtime support;
- NVIDIA lists image extraction and multimodal understanding among its uses.

Google reports Gemma 4 31B at 0.131 average edit distance on OmniDocBench 1.5, better than smaller Gemma 4 variants in the same card. That is evidence for document/OCR capability, not evidence of nutrition or portion accuracy. NVIDIA's published NVFP4 evaluation is primarily text/reasoning; Fond must validate the quantized checkpoint on images itself.

### Candidate models if a role misses its quality bar

| Role/problem | Candidate | Reason to evaluate | Current risk |
|---|---|---|---|
| Difficult meal decomposition or spatial portions | `Qwen/Qwen3-VL-30B-A3B-Instruct` | Apache 2.0, 3B-active MoE, strong OCR/spatial claims, vLLM supports its architecture | Exact checkpoint is not in NVIDIA's Spark model matrix; requires an ARM64 serving spike |
| Difficult meals or English label/document reasoning | `nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4` | Explicit one-Spark support, 21 GB footprint, JSON output, OCRBenchV2 NVFP4 65.77 vs BF16 65.80 | English-only and broader omni scope than Fond needs |
| Dense label OCR/layout | PaddleOCR-VL or another document model | A specialized parser may beat a generalist on glossy/curved labels | Separate runtime and output-normalization work; introduce only after measured need |

Do not ensemble by default. A challenger replaces one role only when it improves that role's primary quality metric, preserves 100% schema and semantic conformance, and stays below the latency budget.

## Model evaluation

Generic multimodal leaderboards do not answer whether a model can estimate a mixed meal or read a curved nutrition label. Selection is a measured product decision.

### Meal lane

Use Nutrition5k where licensing and data availability permit, plus sanitized first-party fixtures covering:

- single foods and multi-item plates;
- soups, casseroles, sauces, and partially occluded ingredients;
- visible reference objects and no-reference portions;
- hint/image agreement and conflict;
- non-food and too-ambiguous images.

Track calorie/protein/carbohydrate/fat percentage MAE, ingredient recall, correction distance before confirmation, confidence calibration, abstention quality, schema validity, and p50/p95 end-to-end latency.

### Nutrition-label lane

Create a sanitized first-party set covering US and other expected label formats, glare, curvature, foil, partial crops, small text, and non-one serving amounts. Track exact field precision/recall/F1 for serving size, calories, protein, carbohydrate, and fat. Serving multiplication remains deterministic in Swift and must never be delegated to the model.

### Release gates

- 100% syntactic internal-candidate and external `MealAnalysisV2` JSON Schema conformance through constrained decoding plus gateway envelope construction.
- 100% semantic validation after decoding: finite/nonnegative values, required mode-specific fields, bounded counts, valid confidence values, ordered calorie ranges, schema version 2, and well-formed immutable model provenance.
- p95 image-to-validated-response latency below 30 seconds on the Spark over the tailnet.
- No prompt, image, generated text, or response object in logs or persistent storage.
- Human review confirms low-confidence and ambiguous inputs produce uncertainty or clarification rather than false precision.

## Tailnet transport

Tailscale Serve is the recommended ingress:

```text
Fond URLSession
  -> HTTPS to spark-name.tailnet-name.ts.net
  -> Tailscale WireGuard + grant
  -> Tailscale Serve TLS termination
  -> http://127.0.0.1:8787
  -> Fond Gateway
```

Why:

- Serve is tailnet-only; Funnel is the public product and is explicitly excluded.
- Serve provisions a publicly trusted certificate for the private `*.ts.net` hostname, satisfying iOS App Transport Security without exceptions.
- MagicDNS names work with connect-by-name and VPN-on-demand behavior; a raw `100.x` address would not match the certificate.
- Apple excludes VPN interfaces from Local Network Privacy, so this path does not require a local-network prompt or Bonjour entitlement.
- Serve removes spoofed incoming `Tailscale-User-*` headers before adding trusted identity headers. The backend must still bind to loopback so peers cannot bypass Serve and forge them.
- Tailnet grants restrict which identity may connect, while App Attest independently authenticates Fond and prevents request replay.

The grant must be deny-by-default and scope Brendan's Tailscale identity to the tagged Spark service on TCP 443. Disable key expiry only for the unattended tagged Spark node, enable device approval, and evaluate Tailnet Lock before production. HTTPS certificate transparency publishes the machine hostname, so choose a non-identifying Spark machine name before enabling certificates.

Fond should use `URLSession` with `waitsForConnectivity` and its existing durable retry queue. A missing Tailscale path, sleeping Spark, or unavailable model is a normal offline condition. No cloud fallback is configured or offered.

## Gateway design

Reuse the current TypeScript analyzer's platform-independent contracts and security logic rather than rewriting them:

- `AnalyzeRequest` schema version 2, the existing response fields, and validators, refined into an envelope-free internal candidate plus gateway-authored `MealAnalysisV2`;
- canonical request serialization and image SHA-256 binding;
- App Attest verification, counters, challenge expiry, and replay rules;
- privacy-safe errors and bounded request parsing;
- model abstraction and strict final validation.

Replace Cloudflare-specific adapters with:

- a Node 24 ARM64 HTTP service;
- local SQLite for anonymous App Attest/challenge/replay/rate-limit state;
- a vLLM chat-completions adapter using image input and `structured_outputs.json`;
- a versioned role-profile loader;
- bounded local metrics and body-free logs.

The App Attest native dependency must compile and pass real fixture verification in the ARM64 gateway container before this runtime is accepted. If Node's built-in SQLite maturity or container compatibility fails the spike, select one explicit SQLite library with verified Linux ARM64 support rather than adding a second database service.

### Persistence allowlist

Only these categories may persist:

- anonymous App Attest key identifier and public key/receipt metadata;
- monotonic assertion counter;
- expiring challenge hash/state;
- request replay identifier/fingerprint and expiry;
- coarse rate-limit counters.

Images, hints, prompts, Tailscale identity, model inputs, generated text, structured responses, meal content, Health data, goals, and user identity are forbidden from SQLite and logs.

## Deployment topology

Docker Compose contains:

- `gateway`: private network access to vLLM, loopback host mapping `127.0.0.1:8787`, security-state volume, no model cache;
- `vllm-gemma`: no host port, read-only pinned model cache, explicit memory/context/image/concurrency bounds;
- private internal network with no external model-server exposure.

Tailscale runs on the host and Serve proxies the gateway loopback port. The Hugging Face token is used only to obtain pinned weights, is not present in the running containers, and is never included in Compose or logs. Health checks distinguish process liveness from readiness; readiness requires SQLite and a synthetic schema-constrained model probe.

Updates are promoted only after sanitized role evaluations. Rollback restores the prior pinned Compose/model profile. After the one-time `MealAnalysisV2` migration, model swaps that preserve field semantics do not change the iPhone schema or validation logic. Security-schema changes use explicit expand/contract SQLite migrations with a tested encrypted checkpoint.

## Threat model and controls

| Threat | Control |
|---|---|
| Public or LAN access | No host/public vLLM port; gateway loopback only; Serve not Funnel |
| Another tailnet device | Deny-by-default grant plus App Attest |
| Modified/rehosted client | App Attest assertion bound to exact request and monotonic counter |
| Replay | Request ID/fingerprint and assertion counter in atomic local SQLite transactions |
| Oversized/malformed image | Existing MIME, magic-byte, decoded-size, body-size, and schema checks |
| Prompt injection through hint/image | Bounded hint, fixed system contract, constrained output, semantic validation; model cannot mutate local data |
| Sensitive logs | Structured allowlisted fields only; bounded local journal; no body/header/model text |
| DGX compromise | Disk encryption, least-privilege containers/volumes, pinned images, local patching; compromise remains capable of seeing in-flight images and is an accepted local trust assumption |
| Security DB loss | Client receives unknown-key failure and performs fresh App Attest registration; no meal data is lost because none is stored there |
| Spark/Tailscale outage | Durable local queue, later retry, manual entry, no cloud fallback |

## Recommended implementation order

1. Configure SSH access to the Spark and record DGX OS, CUDA, Docker, disk, memory, Tailscale, MagicDNS, and node identity without changing services.
2. Run an ARM64 spike: pinned Gemma/vLLM container, one local JPEG, constrained image-dependent JSON, latency/memory evidence.
3. Port the gateway adapters to Node/Linux ARM64 and prove App Attest fixtures and local SQLite replay atomicity.
4. Add Compose isolation, readiness, bounded logs, model profiles, and sanitized evaluation tooling.
5. Configure Tailscale tag/grant/HTTPS/Serve and prove denied/allowed paths.
6. Change Fond's Release base URL to the private hostname, remove Cloudflare/OpenAI deployment dependencies, and retain App Attest/offline/manual behavior.
7. Run the complete simulator, Worker/gateway, Spark, privacy, and physical-iPhone verification story.

## Material uncertainties to resolve by spike

- Exact vLLM image tag/digest that simultaneously supports Linux ARM64, CUDA 13/GB10, Gemma 4 image input, NVIDIA ModelOpt NVFP4, and constrained JSON.
- Gemma 4 31B NVFP4 image quality relative to BF16; NVIDIA's published quantization table is not a multimodal food benchmark.
- Real p95 image-to-JSON latency and unified-memory use on this Spark.
- Linux ARM64 compatibility of the existing `node-app-attest` dependency.
- Whether the Tailscale account configuration supports the desired grant, device approval, Tailnet Lock, and logging features.

## Primary sources

- NVIDIA DGX Spark product and hardware: https://www.nvidia.com/en-us/products/workstations/dgx-spark/ and https://docs.nvidia.com/dgx/dgx-spark/hardware.html
- NVIDIA DGX Spark release notes and known issues: https://docs.nvidia.com/dgx/dgx-spark/release-notes.html and https://docs.nvidia.com/dgx/dgx-spark/known-issues.html
- NVIDIA DGX Spark playbooks: https://github.com/NVIDIA/dgx-spark-playbooks
- NVIDIA vLLM Spark playbook: https://build.nvidia.com/spark/vllm.md
- vLLM supported multimodal models: https://docs.vllm.ai/en/stable/models/supported_models/
- vLLM structured outputs: https://docs.vllm.ai/en/stable/features/structured_outputs/
- Google Gemma 4 31B model card: https://huggingface.co/google/gemma-4-31B-it
- NVIDIA Gemma 4 31B NVFP4 model card: https://huggingface.co/nvidia/Gemma-4-31B-IT-NVFP4
- Qwen3-VL 30B-A3B model card: https://huggingface.co/Qwen/Qwen3-VL-30B-A3B-Instruct
- NVIDIA Nemotron 3 Nano Omni NVFP4 model card: https://huggingface.co/nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4
- Tailscale Serve: https://tailscale.com/docs/features/tailscale-serve
- Tailscale MagicDNS and HTTPS: https://tailscale.com/docs/features/magicdns and https://tailscale.com/docs/how-to/set-up-https-certificates
- Tailscale grants and key expiry: https://tailscale.com/docs/features/access-control/grants and https://tailscale.com/docs/features/access-control/key-expiry
- Apple App Transport Security: https://developer.apple.com/documentation/BundleResources/Information-Property-List/NSAppTransportSecurity
- Apple Local Network Privacy and connect-by-name guidance: https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy and https://developer.apple.com/documentation/technotes/tn3151-choosing-the-right-networking-api
