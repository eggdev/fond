# Fond Local Calorie Model Selection Design

**Status:** Approved for specification
**Date:** 2026-07-21
**Scope:** Select, evaluate, and operate commercial-safe local models for calorie analysis on one NVIDIA DGX Spark, while establishing reusable role boundaries for later Fond agents.

## 1. Goal

Build a measured, reproducible path to the right local calorie-analysis pipeline rather than preselecting a model from generic leaderboards.

The first release covers:

- prepared meals captured from one or more photos;
- optional depth data, reference objects, and bounded user answers;
- nutrition-label extraction;
- deterministic calorie and macronutrient calculation from a versioned local nutrition database;
- one household with serial inference and a p95 end-to-end latency below 30 seconds;
- commercial-safe models, datasets, and runtime dependencies;
- correction data suitable for local retrieval and later adapter training.

The design maps future recipe and workout roles but does not select or implement their models.

This specification supersedes any prior decision to treat one named multimodal model as Fond's predetermined calorie model. Every candidate must earn promotion through the process below.

## 2. Core decision

Use a modular evidence-to-nutrition pipeline. A generative model may identify foods, visible ingredients, preparation assumptions, and uncertainty. It must not author the production calorie arithmetic.

```mermaid
flowchart LR
    Capture[Photos, optional depth, note] --> Assess[Capture assessor]
    Assess --> Interpret[Meal interpreter VLM]
    Interpret --> Portion[Portion estimator]
    Portion --> Resolve[Local nutrition resolver]
    Resolve --> Calculate[Deterministic calculator]
    Calculate --> Uncertainty[Uncertainty controller]
    Uncertainty --> Confirm[User correction and confirmation]

    Label[Label photo] --> OCR[Label OCR model]
    OCR --> Validate[Strict field validator]
    Validate --> Confirm
```

Nutrition-label extraction is a separate role because document reading and prepared-meal estimation have different models, metrics, and failure modes.

A single-VLM pipeline and a food-specialized end-to-end model remain benchmark challengers. They are not the default production architecture.

## 3. Components and boundaries

### 3.1 Capture assessor

The capture assessor checks blur, framing, food visibility, scale evidence, and agreement between views. It returns either usable evidence or one concrete request: another angle, depth capture, a reference object, or a bounded user answer.

### 3.2 Meal interpreter

The meal interpreter returns structured candidates:

- normalized food descriptions;
- visible ingredients and component boundaries;
- likely preparation methods;
- alternative identities;
- assumptions and uncertainty.

It does not return authoritative calories or select an unverified nutrition record.

### 3.3 Portion estimator

The portion estimator produces grams or bounded gram ranges per component. It uses evidence in this order:

1. RGB-D when available;
2. multiple overlapping RGB views;
3. known-size references or plate/container geometry;
4. bounded user answers;
5. a wider range or abstention when the evidence remains insufficient.

RGB-only and RGB-D performance are evaluated and reported separately.

### 3.4 Nutrition resolver

The resolver searches a locally cached, versioned, commercially usable nutrition database. It normalizes food names, preparation methods, units, and per-gram nutrients. Ambiguous matches remain explicit alternatives and may trigger a follow-up or manual selection.

### 3.5 Deterministic calculator

The calculator multiplies versioned per-gram nutrient values by estimated component mass and sums the components. It propagates mass and identity uncertainty into calorie and macro ranges. Serving multiplication for labels remains deterministic.

### 3.6 Label extractor

The label extractor reads only visible values. Strict validators check field association, decimal points, numbers, and units. Unreadable or inconsistent values remain unresolved; they are never guessed.

### 3.7 Uncertainty controller

The controller decides whether to:

- return a candidate;
- ask a bounded follow-up;
- request better evidence;
- widen the reported range;
- require manual entry.

A point estimate is shown only when the defensible uncertainty is below a calibration threshold frozen from development data in the role profile. Otherwise Fond presents a range and the assumptions driving it.

### 3.8 Role registry

Every runtime role pins:

- public role and pipeline version;
- model repository and immutable revision;
- quantization and runtime image digest;
- prompt and output-schema versions;
- context, image, output-token, timeout, concurrency, and memory limits;
- dataset and nutrition-database versions;
- evaluation report and release decision.

Fond accesses a bounded analysis API. Model-serving APIs are private to the role router; there is no general chat endpoint.

## 4. Candidate portfolio

The initial compatibility and development benchmark includes these commercially usable candidates.

### Meal and capture understanding

| Candidate | Purpose in benchmark | License evidence |
|---|---|---|
| `Qwen/Qwen3-VL-8B-Instruct` | Compact dense baseline | Apache-2.0 model card |
| `Qwen/Qwen3-VL-30B-A3B-Instruct` | Larger MoE quality candidate | Apache-2.0 model card |
| `nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4` | Spark-validated 21 GB NVFP4 candidate | NVIDIA Open Model Agreement; commercial use stated in model card |
| `nvidia/Gemma-4-31B-IT-NVFP4` | Dense NVFP4 quality challenger | Apache-2.0 model card |

### Nutrition-label extraction

| Candidate | Purpose in benchmark | License evidence |
|---|---|---|
| `PaddlePaddle/PaddleOCR-VL-1.6` | Compact document/OCR specialist | Apache-2.0 model card |
| Best two general VLMs | Generalist comparison baselines | Candidate-specific evidence above |

### Portion estimation

The first benchmark establishes reproducible RGB and RGB-D baselines using the commercial-safe Nutrition5k dataset. Community checkpoints may enter only as challengers after their weights, preprocessing, split, metric implementation, and license are verified. Download count or qualitative examples are not acceptance evidence.

A task-specific mass regressor or segmentation-plus-regression model becomes a production candidate only if it improves held-out calorie quality after deterministic database resolution.

The candidate list is a starting field, not a commitment. A newly released commercial-safe model may enter before the benchmark freezes if it satisfies the same reproducibility and DGX compatibility requirements.

## 5. Benchmark data

### 5.1 Public foundation

Use Nutrition5k under CC BY 4.0 with its official split preserved. Record attribution and dataset version. Nutrition5k supplies measured dish mass, ingredients, calories, macros, multiple side views, and available overhead RGB-D data.

Its cafeteria and capture-rig bias must be reported. It cannot be the only release evidence for ordinary household images.

### 5.2 Fond development set

Create a visible development set with at least:

- 100 prepared meals;
- 100 nutrition labels.

Ground truth comes from weighed ingredients, known recipes, package labels, food-scale measurements, or another documented authoritative method.

Prepared-meal strata include:

- single and multi-component meals;
- mixed dishes, soups, casseroles, sauces, dressings, and oils;
- visible and hidden ingredients;
- known and unknown preparation methods;
- RGB-only, multiple-view, reference-object, and RGB-D captures;
- occlusion, missing scale, conflicting hints, non-food, and intentionally ambiguous inputs.

Label strata include:

- glare, blur, curvature, foil, perspective, small text, and partial crops;
- single- and dual-column labels;
- per-serving and per-100-unit formats;
- decimal and unit traps;
- intentionally unreadable fields.

Development data may be used to refine prompts, schemas, capture guidance, database matching, and follow-up policy.

### 5.3 Locked held-out set

Before prompt refinement finishes, seal a private test set with at least:

- 200 prepared meals;
- 200 nutrition labels.

It must contain household and external examples, documented ground truth, and the same coverage dimensions as the development set. No held-out example may be used for prompt tuning, threshold selection, retrieval development, adapter training, or model selection before the final run.

## 6. Model-selection gates

### Gate A: compatibility screening

For each candidate on the actual DGX Spark:

1. verify the exact license and commercial-use terms;
2. pin the model repository and immutable revision;
3. pin the runtime image digest and quantization;
4. download and hash the weights;
5. prove ARM64/Blackwell startup;
6. run structured meal, multi-image, and capture-assessment probes as applicable;
7. measure cold start, peak unified memory, p50 latency, and p95 latency;
8. record schema failures and unsupported capabilities;
9. verify enough memory remains for the gateway, database, required resident models, CUDA workspaces, KV cache, and the OS;
10. stop and unload the candidate before screening the next heavyweight model.

Eliminate a candidate if its terms are not commercial-safe, the runtime is not reproducible, required image behavior is unsupported, or p95 latency exceeds 30 seconds under the target request profile.

### Gate B: development benchmark

Run these variants on the complete development set:

1. each meal VLM producing direct calorie estimates as a baseline;
2. each meal VLM producing food identity and mass estimates followed by deterministic database calculation;
3. the strongest meal VLMs combined with a dedicated portion/mass estimator;
4. RGB-only, multi-view/reference, and RGB-D evidence paths;
5. PaddleOCR-VL and the strongest general VLMs on identical label inputs;
6. simple food classification plus average-serving lookup as a non-generative baseline.

Analyze failures by stratum, not only aggregate score. Prompt, schema, capture, and matching changes stop after this gate. Freeze the strongest two meal pipelines and strongest two label pipelines.

### Gate C: locked evaluation

1. freeze model revisions, quantization, runtime digests, prompts, schemas, database, calculator, and thresholds;
2. run each finalist on the untouched held-out set;
3. compute every metric in section 7;
4. reject any finalist that fails an invariant release gate;
5. select from the acceptable accuracy/latency Pareto frontier;
6. prefer the smaller pipeline when quality is statistically indistinguishable;
7. publish a local reproducibility report containing configurations, aggregate results, and the promotion decision without personal images or sensitive content.

All thresholds are frozen before Gate C and cannot change in response to held-out results. A later threshold revision requires a reviewed profile version and a new locked test set.

## 7. Metrics and release gates

### 7.1 Prepared meals

Measure:

- food-component precision, recall, and F1;
- ingredient and preparation-method accuracy;
- portion mass MAE in grams and percentage error;
- calorie MAE, median absolute percentage error, and p90 error;
- protein, carbohydrate, and fat errors;
- prediction-interval coverage and average width;
- follow-up and abstention recall;
- correction burden before confirmation;
- p50 and p95 end-to-end latency;
- peak unified memory.

A confidently wrong meal is a high-confidence candidate with calorie error above 50%, a missed major component, or a materially wrong preparation assumption.

### 7.2 Nutrition labels

Measure:

- exact-match accuracy for serving size, calories, protein, carbohydrate, and fat;
- numeric-value and unit accuracy separately;
- complete-label accuracy;
- unsupported or hallucinated field rate;
- abstention recall on unreadable fields;
- correction burden;
- p50 and p95 latency.

Meaningful decimal and unit differences are full failures.

A confidently wrong label field is a high-confidence extracted value or unit that does not exactly match the visible ground truth.

### 7.3 Invariant release gates

Every production pipeline must achieve:

- 100% output-schema and semantic conformance;
- no generative-model arithmetic in the production calorie path;
- no silently invented label fields;
- at least 95% abstention or follow-up recall on intentionally ambiguous inputs;
- less than 2% confidently wrong prepared-meal results;
- less than 1% confidently wrong label fields;
- at least 90% empirical coverage for returned calorie ranges;
- p95 end-to-end latency below 30 seconds;
- no image, depth data, prompt, model output, correction, or nutrition result in DGX logs;
- complete model, database, prompt, schema, and calculator provenance for every candidate.

The development benchmark establishes any additional accuracy thresholds from measured baselines and product usefulness before Gate C begins. If no candidate clears the frozen gates, Fond keeps the feature behind development controls rather than weakening them.

## 8. Runtime data flow

### 8.1 Prepared meal

1. Fond captures one or more RGB images and depth when available.
2. The capture assessor checks evidence quality.
3. Fond requests one concrete improvement when evidence is inadequate.
4. The meal interpreter returns structured components, alternatives, assumptions, and uncertainty.
5. The portion stage estimates grams or gram ranges.
6. The nutrition resolver returns versioned database candidates.
7. Ambiguous matches or preparation methods trigger a bounded follow-up or manual choice.
8. The deterministic calculator computes calories and macros.
9. The uncertainty controller propagates identity and mass uncertainty into ranges.
10. Fond presents components, portions, assumptions, nutrition, ranges, and unresolved questions.
11. The user confirms or corrects the candidate before local persistence.

### 8.2 Nutrition label

1. Fond captures the label.
2. The capture assessor requests another image when needed.
3. The label model extracts only visible values.
4. Deterministic validators check fields, numbers, decimal points, and units.
5. Unreadable or inconsistent fields remain unresolved.
6. Fond applies deterministic serving multiplication after the user confirms consumption.

### 8.3 Provenance

Every candidate carries:

- role and pipeline version;
- model repository, immutable revision, and quantization;
- prompt and schema version;
- nutrition-database version and record identifiers;
- calculator version;
- capture mode and evidence types;
- confidence, ranges, assumptions, and unresolved fields.

The DGX returns provenance but does not persist meal content. Fond stores confirmed nutrition and the provenance required to audit it.

## 9. Failure behavior

| Failure | Required behavior |
|---|---|
| DGX or required model unavailable | Retain the capture locally, support later retry, and offer manual entry |
| Poor image or missing scale | Request one concrete capture improvement |
| Conflicting views | Ask which view reflects the consumed serving; do not average blindly |
| Unknown or ambiguous food | Return bounded alternatives or request a description |
| Hidden oil, sauce, filling, or preparation | Ask a targeted question or widen the range |
| Portion estimators disagree | Use the union of defensible ranges and lower confidence |
| No acceptable nutrition match | Require selection or manual entry; never substitute a loosely related food |
| OCR uncertainty | Leave the field unresolved and request another image or correction |
| Model timeout or invalid output | Discard the output and return a retryable model failure |
| Semantic validation failure | Discard the candidate; do not heuristically repair nutrition values |
| Pipeline exceeds 30 seconds | Terminate the request and preserve the local pending capture |
| Pinned database or model unavailable | Refuse unreproducible analysis rather than changing versions silently |

The system fails toward more evidence or manual entry, never toward invented precision.

## 10. Privacy and persistence

The DGX may receive only:

- meal or label images;
- depth and geometry metadata needed for portion estimation;
- optional bounded user answers;
- anonymous request identifiers and authentication material.

Health history, weight, goals, prior meals, identity, analytics, and unrelated application state do not cross the phone boundary.

Images, depth data, prompts, intermediate components, model output, corrections, and nutrition results remain memory-only on the DGX. Runtime logs contain only allowlisted operational metadata: role, version, coarse status, latency bucket, and response size. Production inference has no model-registry credential, hosted telemetry, public model endpoint, or cloud-model fallback.

Confirmed correction data intended for retrieval or later training remains local to Fond-controlled storage under an explicit, versioned dataset policy. It is not an incidental gateway log.

## 11. Future role portfolio

The DGX hosts a small role-based portfolio rather than one permanent model per feature:

1. a vision-language model for visual interpretation;
2. a compact document/OCR model;
3. a later text reasoning/planning model for recipe and workout roles;
4. an embedding model for confirmed meals, recipes, exercises, and nutrition records;
5. bounded numerical models such as portion regressors when they beat the general pipeline.

For one household and serial inference:

- keep frequently used small models resident;
- keep one primary larger VLM resident when the measured memory budget permits;
- load uncommon specialists on demand;
- queue heavyweight work rather than running competing large models concurrently;
- reserve explicit headroom for the OS, CUDA, model workspaces, and KV cache.

Future roles use the same registry and promotion process but have separate datasets and release metrics. Recipe or workout quality is never inferred from calorie-benchmark performance.

## 12. Learning from corrections

Confirmed and corrected meals form a versioned local dataset containing:

- evidence type and sanitized capture references;
- corrected components and preparation;
- corrected mass or serving information;
- resolved nutrition-record identifiers;
- final deterministic nutrients;
- model and pipeline provenance.

Adaptation order:

1. exact confirmed-meal and household-recipe retrieval;
2. database matching and deterministic-rule improvements;
3. prompt and schema revisions using development data;
4. LoRA or task-specific regression training after sufficient labeled coverage exists.

A tuned artifact is a challenger. It must beat the unchanged production pipeline on external and household held-out sets. The locked release-test set is never training or prompt-development data.

## 13. Exact execution sequence

### Phase 1: freeze benchmark inputs

1. Create model, dataset, dependency, and license manifests.
2. Download Nutrition5k and preserve its official split.
3. Build Fond development and locked-test sets.
4. Record ground truth using documented authoritative methods.
5. Stratify examples by evidence mode and difficulty.
6. Seal the held-out set before prompt development.

### Phase 2: prepare the DGX Spark

1. Inventory DGX OS, driver, CUDA, Docker, storage encryption, and unified memory.
2. Create isolated model-cache and benchmark-result locations.
3. Install a pinned ARM64/CUDA-compatible serving runtime.
4. Disable telemetry and request logging.
5. Configure memory, context, image, output-token, timeout, and concurrency limits.
6. Verify one sanitized image request before acquiring every candidate.

### Phase 3: screen candidates

For each candidate:

1. verify license and commercial terms;
2. pin repository, revision, runtime digest, and quantization;
3. download and hash weights;
4. start with serial inference;
5. run structured probes;
6. measure startup, memory, and latency;
7. record schema and capability failures;
8. unload before screening the next heavyweight candidate;
9. eliminate candidates that fail compatibility or latency gates.

### Phase 4: build deterministic nutrition services

1. Import and version the selected local nutrition data.
2. Normalize food, preparation, unit, and per-gram fields.
3. assign immutable local record identifiers;
4. implement candidate search and explicit ambiguity handling;
5. implement model-independent calorie and macro calculation;
6. verify calculations against known recipes and labels.

### Phase 5: run development benchmarks

1. Run surviving meal VLMs through identical inputs.
2. Compare direct calorie generation with database-backed calculation.
3. Compare RGB-only, multi-view/reference, and RGB-D portion paths.
4. Compare the OCR specialist with general VLMs on labels.
5. Analyze failures by stratum.
6. Refine prompts, schemas, follow-ups, and capture guidance.
7. Freeze two meal and two label finalists.

### Phase 6: run locked evaluation

1. Freeze all evaluated artifacts and thresholds.
2. Run the complete held-out set once per finalist.
3. Compute accuracy, calibration, abstention, correction, latency, and memory metrics.
4. Reject any candidate failing an invariant gate.
5. Select the smallest acceptable pipeline on the accuracy/latency frontier.
6. Publish the local model-selection and reproducibility report.

### Phase 7: package production roles

1. Create immutable role profiles.
2. Expose only Fond's bounded analysis API.
3. Keep model endpoints private.
4. Add readiness checks for required roles and nutrition data.
5. Verify outage, retry, manual entry, privacy, and provenance behavior.
6. Promote only after the physical-iPhone flow and held-out gates pass.

### Phase 8: prepare specialization

1. Store confirmed corrections locally with provenance.
2. Add household retrieval before tuning.
3. Define minimum sample and coverage requirements for training.
4. Train adapters or numerical specialists only as challengers.
5. Re-run the unchanged locked benchmark before promotion.

## 14. Verification strategy

Verification must prove the full behavior rather than only model startup:

- deterministic metric tests with known predictions;
- database resolution and calorie-calculation tests;
- schema, semantic, and provenance contract tests;
- ambiguous-image, follow-up, abstention, and manual-entry cases;
- RGB-only, multi-view, and RGB-D capture flows;
- strict label decimal, unit, and field-association cases;
- candidate runtime startup, memory pressure, latency, and unload/reload tests on the Spark;
- privacy tests proving prohibited content is absent from logs and persistent DGX surfaces;
- a signed physical-iPhone meal and label walkthrough;
- reproducibility from pinned weights, runtime images, datasets, prompts, schemas, and database versions.

## 15. Acceptance criteria

The model-selection program is complete when:

1. every evaluated candidate has pinned identity, terms, runtime, quantization, and aggregate results;
2. development and locked benchmarks meet the coverage and ground-truth requirements;
3. direct-generation, database-backed, specialist-portion, OCR-specialist, and simple baselines have been compared;
4. the winning pipelines clear every invariant gate and remain below 30-second p95 latency on the actual Spark;
5. production calories and macros come from deterministic versioned data and calculations;
6. uncertainty, follow-up, abstention, and correction behavior is measured and enforced;
7. every candidate response includes reproducible provenance;
8. prohibited data is absent from DGX persistence and logs;
9. Fond completes the physical meal, label, outage, retry, and manual-entry paths;
10. no prior model choice, generic leaderboard, or qualitative demo bypasses the measured promotion process.

## 16. Non-goals

- Selecting recipe-generation or workout-planning models in this cycle.
- Cloud-model fallback or public inference endpoints.
- Multi-household concurrency or production-scale serving.
- Treating image-only calories as measurements.
- Automatically training on every correction.
- Promoting a community checkpoint without reproducible metrics and verified terms.
- Lowering release gates after benchmark results are known.

## 17. Primary sources

- NVIDIA DGX Spark vLLM playbook and model matrix: <https://build.nvidia.com/spark/vllm.md>
- Qwen3-VL 8B model card: <https://huggingface.co/Qwen/Qwen3-VL-8B-Instruct>
- Qwen3-VL 30B-A3B model card: <https://huggingface.co/Qwen/Qwen3-VL-30B-A3B-Instruct>
- NVIDIA Nemotron 3 Nano Omni NVFP4 model card: <https://huggingface.co/nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4>
- NVIDIA Gemma 4 31B NVFP4 model card: <https://huggingface.co/nvidia/Gemma-4-31B-IT-NVFP4>
- PaddleOCR-VL 1.6 model card: <https://huggingface.co/PaddlePaddle/PaddleOCR-VL-1.6>
- Nutrition5k dataset, license, and official split: <https://github.com/google-research-datasets/Nutrition5k>
- Nutrition5k paper: <https://arxiv.org/abs/2103.03375>
