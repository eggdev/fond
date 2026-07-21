# Task 8 Report — Versioned Meal-Analysis Worker Contract

## Result

Implemented the Task 8-only Cloudflare Worker contract, strict validation, OpenAI Responses adapter, and explicit unauthenticated test seam.

- `POST /v1/analyze` accepts only version 1 JSON requests with a UUID request ID, `meal` or `nutrition_label` capture mode, JPEG base64, required-nullable hints, and the Task 9 challenge placeholder.
- The router bounds the encoded body before parsing, accepts only `application/json`, validates base64, and permits at most 4 MiB decoded image data.
- Production remains fail-closed with `AUTH_NOT_CONFIGURED`. Only `createTestWorker` can enter the unauthenticated injected-model route. Task 9 must replace this seam with verified App Attest middleware before deployment.
- `OpenAIVisionModel` uses a dependency-injected Responses client and `gpt-4.1-mini`, sends `input_text` plus a JPEG data URL as `input_image`, uses `auto` detail for meals and `high` for labels, sets `store: false`, and requests strict Structured Outputs.
- No Durable Object or production security implementation was added.

## Official documentation and installed sources consulted

- Cloudflare Workers Best Practices, updated June 3, 2026: <https://developers.cloudflare.com/workers/best-practices/workers-best-practices/>
- Cloudflare Wrangler commands and generated types: <https://developers.cloudflare.com/workers/wrangler/commands/>
- Cloudflare Workers Logs structured observability, updated June 9, 2026: <https://developers.cloudflare.com/workers/observability/logs/workers-logs/>
- OpenAI Structured Outputs: <https://developers.openai.com/api/docs/guides/structured-outputs>
- OpenAI Images and Vision: <https://developers.openai.com/api/docs/guides/images-vision>
- OpenAI `gpt-4.1-mini` model reference: <https://developers.openai.com/api/docs/models/gpt-4.1-mini>
- Context7’s current official OpenAI API corpus for the Responses `text.format`, base64 `input_image`, refusal, incomplete-status, and `output_text` shapes.
- Installed Wrangler 4.112.0 schema at `MealAnalyzer/node_modules/wrangler/config-schema.json`, including `compatibility_date`, `compatibility_flags`, and structured `observability.logs.invocation_logs` fields.
- Installed OpenAI 6.48.0 declarations at `MealAnalyzer/node_modules/openai/resources/responses/responses.d.ts` and typed errors at `MealAnalyzer/node_modules/openai/core/error.d.ts`.
- Latest published Cloudflare runtime declarations fetched as `@cloudflare/workers-types@5.20260721.1`; the generated project declarations are committed at `MealAnalyzer/src/env.d.ts`.

Every planned dependency was checked against npm before installation and is pinned exactly. Wrangler’s generated-types guidance additionally required pinned `@types/node@26.1.1` because `nodejs_compat` is enabled.

## RED / GREEN evidence

### RED

The first runner attempt exposed an installed-API mismatch before test import: pinned `@cloudflare/vitest-pool-workers@0.18.6` no longer exports the legacy `./config` entrypoint. Inspection of its installed exports and Vitest 4 codemod showed the current `cloudflareTest` plugin API, and the test configuration was corrected.

The actual feature RED then ran through the Worker pool and failed both suites because `../src/contracts.js` did not exist. This was the expected missing-validator/model-client state before production code.

A later boundary test exposed a real implementation defect: applying one large regular expression to a 4 MiB image’s base64 text overflowed the Worker stack. The validator was replaced by a bounded linear character scan; the exact 4 MiB test then passed while 4 MiB plus one byte remained rejected.

### GREEN

Final focused Worker test result:

```text
Test Files  2 passed (2)
Tests       49 passed (49)
```

The suite covers valid meal and label requests, request versions and UUIDs, missing nullable hints, extra request fields, unknown capture modes, MIME rejection, malformed base64, the exact decoded 4 MiB boundary, every response object’s `additionalProperties: false`, negative calories, inverted ranges, unsupported response versions, missing nullable item and label fields, prompt-code rejection, meal/label mode invariants, bounded bodies, malformed JSON, dependency injection, refusal, incomplete output, invalid JSON, AJV revalidation, timeout/network/upstream classification, privacy-safe errors, fail-closed production routing, and absence of body/image/hint/result/error-detail logging.

Verification commands:

```text
npm test                         PASS — 49 tests
npm run typecheck                PASS
npm run types:check              PASS
npm run dry-run                  PASS
```

## Contract and privacy limits

`mealAnalysisV1Schema` is the single JSON Schema object passed to both AJV and OpenAI `text.format`. Every object declares every property as required and sets `additionalProperties: false`. Unknown nutrition values are explicitly `null`; omission is invalid. AJV enforces structural and numeric constraints, while local semantic checks enforce non-inverted calorie ranges and the capture-mode label invariant.

The OpenAI request never contains `requestId` or `challenge`. It contains only the image, capture-mode instructions, and bounded nullable hints. The SDK is configured with logging off, zero automatic retries, and a bounded timeout. Worker custom logs contain only a fixed event name, stable error code, HTTP status, and validated request ID. Request bodies, images, hints, model outputs, refusals, upstream messages, and exception messages are never logged or returned.

All API failures use stable error codes and versioned JSON. No API key, App Attest secret, environment secret, deployment route, or production binding is committed.

## Wrangler dry run

Wrangler 4.112.0 accepted the 2026-07-21 compatibility date, `nodejs_compat`, generated `Env` types, and structured observability configuration.

```text
Total Upload: 267.79 KiB / gzip: 52.58 KiB
No bindings found.
--dry-run: exiting now.
```

No deployment was performed.

## Commit and concerns

Task 8 commit: `feat: define private meal analysis contract`

No functional blocker remains within Task 8. The Worker is intentionally unusable in production until Task 9 supplies real authentication and secret bindings. `node-app-attest` is pinned now but intentionally unused; Task 9 owns that integration. The model remains probabilistic even with schema-conformant output, so confidence and calorie ranges are part of the contract rather than a claim of nutritional precision.

## Independent-review hardening

The review follow-up added adversarial tests before changing production code. The RED run had six expected failures:

1. valid base64 with non-JPEG or truncated magic bytes reached the model boundary;
2. a canonical maximum request containing a 4 MiB image, emoji hints, and worst-case JSON-escaped challenge text exceeded the old body cap;
3. model output could provide an attacker-controlled `model` value;
4. a caller timeout crossing the real OpenAI SDK boundary surfaced as `APIUserAbortError` and mapped to a 502;
5. direct `APIUserAbortError` classification also mapped to a 502.

The shared output schema now uses OpenAI Structured Outputs’ supported single-value `enum` for `model` rather than unsupported JSON Schema `const`. The enum is sourced from the same `OPENAI_MODEL` constant used by the request adapter, and the adapter sets the returned field from that server constant after successful validation. Spoofed provenance is rejected.

`APIUserAbortError` now maps to the same privacy-safe `MODEL_TIMEOUT` / 504 response as SDK connection timeouts and platform `AbortError`. A fake `fetch` driven through the real `OpenAIResponsesClient` proves the SDK-boundary behavior without network access.

The request-body cap is derived from the exact maximum base64 expansion, six JSON bytes of worst-case escaped headroom for each allowed hint/challenge UTF-16 code unit, and fixed envelope headroom. Tests send a canonical maximum 4 MiB JPEG with emoji and escaped control characters, prove it reaches the injected model, and prove a one-byte-larger image is rejected. Hint and challenge code-unit maxima are also tested directly.

The request validator now decodes only the first base64 quantum and requires the three-byte JPEG start-of-image marker `FF D8 FF` before any model call. It never decodes or copies the full image for MIME validation.

The official Structured Outputs supported-schema guidance was consulted for the single-value enum decision: <https://developers.openai.com/api/docs/guides/structured-outputs#supported-schemas>.

Final follow-up verification:

```text
npm test                         PASS — 56 tests
npm run typecheck                PASS
npm run types:check              PASS
npm run dry-run                  PASS
Total Upload: 268.63 KiB / gzip: 52.82 KiB
No bindings found.
--dry-run: exiting now.
```

Independent-review hardening commit: `fix: harden meal analysis trust boundaries`
