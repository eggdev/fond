#!/usr/bin/env bash
set -euo pipefail

readonly SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
readonly DEPLOY_DIR="${FOND_CANARY_DEPLOY_DIR:-$SCRIPT_DIR}"
readonly CANARY_TEST_MODE="${FOND_CANARY_TEST_MODE:-0}"
if [[ "$CANARY_TEST_MODE" != 1 ]] &&
  [[ -n "${PROBE_IMAGE_FILE+x}" || -n "${PROBE_IMAGE_SHA256+x}" ||
    -n "${CANARY_EXPECTATIONS_FILE+x}" ]]; then
  printf 'smoke-test: canary overrides require FOND_CANARY_TEST_MODE=1\n' >&2
  exit 1
fi
readonly PROBE_IMAGE_FILE="${PROBE_IMAGE_FILE:-$HOME/.config/fond/smoke-meal.jpg}"
readonly EXPECTED_PROBE_IMAGE_SHA256="${PROBE_IMAGE_SHA256:-6722e948a44f36a804bd762638c496bcaf971b7bda46a6b3301811d61d616831}"
readonly CANARY_EXPECTATIONS_FILE="${CANARY_EXPECTATIONS_FILE:-$SCRIPT_DIR/canary-expectations.json}"
readonly CANARY_VALIDATOR_FILE="${CANARY_VALIDATOR_FILE:-}"
readonly EXPECTED_CANARY_VALIDATOR_SHA256="${EXPECTED_CANARY_VALIDATOR_SHA256:-}"

fail() {
  printf 'smoke-test: %s\n' "$1" >&2
  exit 1
}

mode='run'
if (( $# > 0 )); then
  [[ $# == 1 && "$1" == '--preflight' ]] || fail 'usage: spike-runtime.sh [--preflight]'
  mode='preflight'
fi

[[ -f "$PROBE_IMAGE_FILE" && -s "$PROBE_IMAGE_FILE" ]] || \
  fail 'missing sanitized JPEG at the configured canary fixture path'
(( $(stat -c '%s' "$PROBE_IMAGE_FILE") <= 4 * 1024 * 1024 )) || \
  fail 'probe image exceeds four MiB'
header="$(od -An -tx1 -N3 "$PROBE_IMAGE_FILE" | tr -d ' \n')"
[[ "$header" == 'ffd8ff' ]] || fail 'probe image is not a JPEG'
read -r probe_image_sha256 _ < <(sha256sum -- "$PROBE_IMAGE_FILE")
[[ "$probe_image_sha256" == "$EXPECTED_PROBE_IMAGE_SHA256" ]] || \
  fail 'probe image SHA-256 mismatch'
[[ -f "$CANARY_EXPECTATIONS_FILE" && -s "$CANARY_EXPECTATIONS_FILE" ]] || \
  fail 'canary expectation manifest is missing or empty'
(( $(stat -c '%s' "$CANARY_EXPECTATIONS_FILE") <= 64 * 1024 )) || \
  fail 'canary expectation manifest exceeds 64 KiB'
python3 -c 'import json,sys; json.load(open(sys.argv[1], encoding="utf-8"))' \
  "$CANARY_EXPECTATIONS_FILE" || fail 'canary expectation manifest is not valid JSON'
read -r canary_expectations_sha256 _ < <(sha256sum -- "$CANARY_EXPECTATIONS_FILE")

if [[ "$mode" == preflight ]]; then
  printf 'canary_fixture_preflight=passed\n'
  exit 0
fi
[[ -f "$CANARY_VALIDATOR_FILE" && -s "$CANARY_VALIDATOR_FILE" ]] || \
  fail 'trusted canary validator is missing or empty'
[[ "$EXPECTED_CANARY_VALIDATOR_SHA256" =~ ^[0-9a-f]{64}$ ]] || \
  fail 'trusted canary validator SHA-256 is missing or invalid'
read -r canary_validator_sha256 _ < <(sha256sum -- "$CANARY_VALIDATOR_FILE")
[[ "$canary_validator_sha256" == "$EXPECTED_CANARY_VALIDATOR_SHA256" ]] || \
  fail 'trusted canary validator SHA-256 mismatch'

docker compose --project-directory "$DEPLOY_DIR" --env-file "$DEPLOY_DIR/.env" \
  run --rm --no-deps --quiet-pull -T \
  --volume "$PROBE_IMAGE_FILE:/probe.jpg:ro" \
  --volume "$CANARY_EXPECTATIONS_FILE:/canary-expectations.json:ro" \
  --volume "$CANARY_VALIDATOR_FILE:/app/dist/canaryValidator.js:ro" \
  --env "EXPECTED_PROBE_IMAGE_SHA256=$EXPECTED_PROBE_IMAGE_SHA256" \
  --env "EXPECTED_CANARY_EXPECTATIONS_SHA256=$canary_expectations_sha256" \
  gateway node --input-type=module - <<'NODE'
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { Effect } from 'effect';
import {
  CanaryValidationError,
  decodeCanaryExpectations,
  validateCanaryAnalysis,
} from '/app/dist/canaryValidator.js';
import { makeVllmClient } from '/app/dist/vllmClient.js';

function safeFailureCode(error) {
  if (error instanceof CanaryValidationError) {
    return error.code;
  }
  if (
    typeof error === 'object'
    && error !== null
    && typeof error.code === 'string'
    && /^[A-Z][A-Z0-9_]*$/.test(error.code)
  ) {
    return error.code;
  }
  return 'CANARY_EXECUTION_FAILED';
}

function failWithCode(code) {
  const error = new Error(code);
  error.code = code;
  throw error;
}

try {
  const expectationsText = await readFile('/canary-expectations.json', 'utf8');
  if (
    createHash('sha256').update(expectationsText).digest('hex')
    !== process.env.EXPECTED_CANARY_EXPECTATIONS_SHA256
  ) {
    failWithCode('CANARY_EXPECTATIONS_HASH_MISMATCH');
  }
  const expectations = decodeCanaryExpectations(JSON.parse(expectationsText));
  const image = await readFile('/probe.jpg');
  const imageSHA256 = createHash('sha256').update(image).digest('hex');
  if (imageSHA256 !== process.env.EXPECTED_PROBE_IMAGE_SHA256) {
    failWithCode('CANARY_FIXTURE_HASH_MISMATCH');
  }
  const request = {
    schemaVersion: 3,
    requestId: '123e4567-e89b-42d3-a456-426614174000',
    mode: 'meal',
    imageBase64: image.toString('base64'),
    mimeType: 'image/jpeg',
    imageSHA256,
    hints: null,
    challenge: 'compatibility-smoke-test',
  };
  const client = makeVllmClient({
    baseUrl: new URL('http://127.0.0.1:8000'),
    servedModelName: 'fond-calorie-analyzer',
    provenance: expectations.expectedModel,
    timeoutMilliseconds: expectations.timeoutMilliseconds,
  });
  const startedAt = performance.now();
  const analysis = await Effect.runPromise(client.analyze(request));
  const elapsedMilliseconds = Math.round(performance.now() - startedAt);
  const summary = validateCanaryAnalysis(
    analysis,
    expectations,
    elapsedMilliseconds,
  );
  console.log(`canary_schema_version=${summary.schemaVersion}`);
  console.log('canary_model_provenance=valid');
  console.log(`canary_item_count=${summary.itemCount}`);
  console.log(`canary_total_calories=${summary.totalCalories}`);
  console.log(`canary_total_protein_grams=${summary.totalProteinGrams}`);
  console.log(`canary_total_carbohydrate_grams=${summary.totalCarbohydrateGrams}`);
  console.log(`canary_total_fat_grams=${summary.totalFatGrams}`);
  console.log(`canary_elapsed_milliseconds=${summary.elapsedMilliseconds}`);
  console.log('vllm_model_compatibility=passed');
  console.log('gateway_http_exercised=false');
  console.log('app_attest_exercised=false');
  console.log('release_eligible=false');
} catch (error) {
  console.error(`canary_validation=failed:${safeFailureCode(error)}`);
  process.exitCode = 1;
}
NODE
