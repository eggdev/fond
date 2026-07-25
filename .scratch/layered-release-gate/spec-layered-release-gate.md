---
title: 'Add an unattended layered release gate'
type: 'feature'
created: '2026-07-23'
status: 'complete'
baseline_commit: '9a9b6a08ae92fc48bae5bac8fad9422d5248f925'
context:
  - '{project-root}/.scratch/layered-release-gate/PRD.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Fond has strong gateway, DGX, Swift, UI, and physical-device checks, but they are fragmented; the current no-phone script omits required layers and can be mistaken for complete release evidence.

**Approach:** Replace it with one unattended repo-root gate that composes every automatic check into a fail-closed stage contract, hardens the live sanitized-image canary, and delegates to the existing physical acceptance only through an explicit milestone mode after automatic success.

## Boundaries & Constraints

**Always:** Run every automatic layer on every invocation, cheap deterministic checks before simulator and live-DGX work. Preflight tools, simulator, private DGX readiness/identity, and the pinned fixture. Preserve disposable storage, deterministic UI adapters, body-free logs, immutable provenance, private topology, and the physical receipt. Emit stable passed/failed/not-started stages, actionable failures, nonzero partial results, and explicit physical-device/App-Attest coverage. Detect tracked-source mutation from the run's starting state.

**Ask First:** Any change to the probe image/hash or pinned model identity; production ingress, authentication, App Attest, signing, or gateway API behavior; physical acceptance security/evidence; personal storage; or destructive DGX operations.

**Never:** Add an analyze bypass, test credential, fallback, changed-file classifier, exact-output snapshot, personal fixture, automatic-mode prompt, cloud CI, deployment/provisioning, app migration, user-visible change, or compatibility alias for the superseded command.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|---------------|----------------------------|----------------|
| Automatic pass | Default invocation; all prerequisites and stages healthy | Every automatic stage passes; exit 0; physical device/App Attest reported false | Compact final summary |
| Preflight rejection | Missing tool/config/fixture, unavailable simulator/DGX, unhealthy or unpinned deployment | No expensive stage starts | Exact setup failure; remaining stages not-started; exit nonzero |
| Stage failure | Any required command fails | First failed stage and captured command context are reported; later and physical stages do not run | Failed summary; exit nonzero |
| Canary pass | Hash-pinned JPEG and schema-valid relevant candidate within broad nutrition/time bounds | Privacy-safe aggregate/provenance/timing markers only | Raw image, prompt, prose, and response never logged |
| Canary rejection | Corrupt fixture, timeout, wrong schema/provenance, invalid nutrition/range/items, or unrelated concepts | Live-model stage fails | Sanitized reason only; no mock/fallback |
| Physical milestone | Explicit `--physical` after automatic green | Delegate once to existing signed-iPhone acceptance and retain its receipt | Automatic red prevents delegation; physical failure is release failure |
| Source mutation | Tracked diff after execution differs from its starting snapshot | Source-integrity stage fails | Report changed paths; never claim a pass |

</frozen-after-approval>

## Code Map

- `verify-release.sh` -- authoritative automatic/physical stage orchestration and source-integrity contract.
- `deploy/dgx/test/verify-release.test.sh` -- process-substituted pass, failure, ordering, privacy, and mode coverage.
- `FondGateway/src/canaryValidator.ts` and `FondGateway/test/canaryValidator.test.ts` -- privacy-safe expectation decoding and candidate validation.
- `deploy/dgx/canary-expectations.json` and `spike-runtime.sh` -- pinned fixture bounds and live production-vLLM probe.
- `deploy/dgx/runtime-image-manifest.json`, `verify-private-inference-deployment.sh`, `verify-private-inference-runtime.sh`, and `verify-release-binary.sh` -- trusted DGX image/config identity, exact runtime shape, and production Mach-O/signing verification.
- `deploy/dgx/accept-private-inference-release.sh` and `test/runtime-scripts.test.sh` -- preserved physical acceptance plus deployment/helper contracts.

## Tasks & Acceptance

**Execution:**
- [x] `FondGateway/src/canaryValidator.ts`, `FondGateway/test/canaryValidator.test.ts`, and `deploy/dgx/canary-expectations.json` -- decode a non-sensitive manifest and validate schema/provenance, ranges, bounded items, finite nonnegative nutrition, broad totals, tolerant food concepts, and elapsed timeout without exposing raw output.
- [x] `deploy/dgx/runtime-image-manifest.json`, `deploy/dgx/verify-private-inference-deployment.sh`, `deploy/dgx/verify-private-inference-runtime.sh`, `deploy/dgx/verify-release-binary.sh`, `deploy/dgx/accept-private-inference-release.sh`, `deploy/dgx/spike-runtime.sh`, and `deploy/dgx/test/runtime-scripts.test.sh` -- extract reusable DGX and release-binary checks, pin live images and effective Compose configurations, add fixture-only preflight, run the manifest validator in the production gateway container, preserve physical receipt behavior, and behaviorally cover runtime security contracts.
- [x] `verify-no-phone.sh` → `verify-release.sh` and `deploy/dgx/test/verify-no-phone.test.sh` → `deploy/dgx/test/verify-release.test.sh` -- cut over to a stage registry, preflight, fail-fast execution, tracked-diff comparison, stable summary, and `--physical`; test success, every stage failure, preflight rejection, stdin-free default execution, ordering, statuses, exit codes, and physical gating through a temporary repo with process substitutes.

**Acceptance Criteria:**
- Given the default command and a healthy configured environment, when the gate completes, then all named automatic stages pass in documented order, exit status is zero, and physical/App Attest markers are false.
- Given any prerequisite or required stage fails, when the gate exits, then the first failure is named, all later stages are not-started, no physical command runs, and status is nonzero.
- Given representative canary candidates, when validation runs, then only schema-valid, pinned, finite, plausible, fixture-relevant results pass and rejection output contains no raw response data.
- Given `--physical`, when automatic stages are green, then the existing physical acceptance runs exactly once; otherwise it never starts.
- Given any pre-existing tracked diff, when a successful or failed run ends, then an unchanged diff passes integrity while any new tracked mutation is named and prevents a green result.

## Spec Change Log

- 2026-07-23: Review patches restored XcodeGen synchronization, hardened bootstrap/simulator/private-DGX preflight, authenticated fixture inputs inside the container, validated and surfaced safe canary evidence, made physical milestones truthful on late failure, rechecked source integrity after physical acceptance, and behaviorally exercised the extracted remote runtime verifier. KEEP the staged fail-closed summary, no-bypass canary path, shared physical helpers, and raw-output suppression.
- 2026-07-23: Final review pinned live image IDs and effective Compose configuration hashes, rejected runtime code-mount and SSH option-prefix bypasses, validated complete gateway settings and real iOS Mach-O/signing identity, made cancellation kill surviving process groups, and namespaced nested eligibility evidence. Three independent final reviewers reported no findings.

## Design Notes

`verify-release.sh` owns orchestration, not subsystem assertions. Order: prerequisites (remote deployment, fixture, simulator, and tool preflight), deployment/gate contracts, XcodeGen synchronization, gateway unit/integration/typecheck/build, scoped SwiftLint, Swift unit tests, Release simulator build and binary verification, deterministic UI, immediate DGX revalidation plus live canary, source integrity, then optional physical acceptance followed by a final integrity recheck. Independently executable helpers keep automatic and physical checks shared.

## Verification

**Commands:**
- `bash deploy/dgx/test/verify-release.test.sh` -- every orchestration branch, order, summary, and exit contract passes.
- `npm --prefix FondGateway test -- canaryValidator.test.ts` -- valid and invalid expectation/candidate cases pass without raw-output assertions.
- `bash deploy/dgx/test/runtime-scripts.test.sh` -- shell syntax, extracted helpers, deployment identity, and release-binary contracts pass.
- `FOND_SIMULATOR_ID=A06193F8-E563-4F2F-A00B-E26EB846E552 FOND_DGX_SSH_TARGET=clydeedgar@spark-27d2.local ./verify-release.sh` -- the complete clean-checkout automatic gate exited 0; 196 gateway tests, one gateway integration test, 242 Swift tests, six deterministic UI tests, Release binary inspection, pinned-image/config DGX validation, live canary, and source integrity passed; physical device/App Attest remained false.

## Suggested Review Order

1. `FondGateway/src/canaryValidator.ts`, `FondGateway/test/canaryValidator.test.ts`, and `deploy/dgx/canary-expectations.json` -- confirm the non-sensitive manifest, strict schema/provenance checks, broad nutrition bounds, and privacy-safe failures.
2. `deploy/dgx/spike-runtime.sh`, `runtime-image-manifest.json`, `verify-private-inference-deployment.sh`, and `verify-private-inference-runtime.sh` -- follow the streamed validator, trusted image/config pins, exact container runtime shape, private listeners, and model snapshot.
3. `deploy/dgx/verify-release-binary.sh` and `deploy/dgx/test/runtime-scripts.test.sh` -- inspect Mach-O platform, Apple signing, no-fixture binary checks, and malformed runtime rejection cases.
4. `verify-release.sh` and `deploy/dgx/test/verify-release.test.sh` -- trace preflight, stage order, first failure, signal escalation, source-integrity rechecks, safe canary evidence, and explicit physical gating.
