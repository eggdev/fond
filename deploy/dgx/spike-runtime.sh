#!/usr/bin/env bash
set -euo pipefail

readonly SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
readonly PROBE_IMAGE_FILE="${PROBE_IMAGE_FILE:-$HOME/.config/fond/smoke-meal.jpg}"
readonly EXPECTED_PROBE_IMAGE_SHA256="${PROBE_IMAGE_SHA256:-6722e948a44f36a804bd762638c496bcaf971b7bda46a6b3301811d61d616831}"

fail() {
  printf 'smoke-test: %s\n' "$1" >&2
  exit 1
}

[[ -f "$PROBE_IMAGE_FILE" && -s "$PROBE_IMAGE_FILE" ]] || \
  fail "missing sanitized JPEG: $PROBE_IMAGE_FILE"
(( $(stat -c '%s' "$PROBE_IMAGE_FILE") <= 4 * 1024 * 1024 )) || \
  fail 'probe image exceeds four MiB'
header="$(od -An -tx1 -N3 "$PROBE_IMAGE_FILE" | tr -d ' \n')"
[[ "$header" == 'ffd8ff' ]] || fail 'probe image is not a JPEG'
read -r probe_image_sha256 _ < <(sha256sum -- "$PROBE_IMAGE_FILE")
[[ "$probe_image_sha256" == "$EXPECTED_PROBE_IMAGE_SHA256" ]] || \
  fail "probe image SHA-256 mismatch: $probe_image_sha256"

docker compose --project-directory "$SCRIPT_DIR" --env-file "$SCRIPT_DIR/.env" \
  run --rm --no-deps --quiet-pull -T \
  --volume "$PROBE_IMAGE_FILE:/probe.jpg:ro" \
  gateway node --input-type=module - <<'NODE'
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Effect } from 'effect';
import { makeVllmClient } from '/app/dist/vllmClient.js';

const image = await readFile('/probe.jpg');
const request = {
  schemaVersion: 3,
  requestId: '123e4567-e89b-42d3-a456-426614174000',
  mode: 'meal',
  imageBase64: image.toString('base64'),
  mimeType: 'image/jpeg',
  imageSHA256: createHash('sha256').update(image).digest('hex'),
  hints: null,
  challenge: 'compatibility-smoke-test',
};
const expectedModel = 'nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4@dc5f0b0bfddf8b6e0f5891475be9af05b80126fe#nvfp4';
const client = makeVllmClient({
  baseUrl: new URL('http://127.0.0.1:8000'),
  servedModelName: 'fond-calorie-analyzer',
  provenance: expectedModel,
  timeoutMilliseconds: 60_000,
});
const analysis = await Effect.runPromise(client.analyze(request));
if (analysis.schemaVersion !== 3) {
  throw new Error(`unexpected analysis schema: ${analysis.schemaVersion}`);
}
if (analysis.model !== expectedModel) {
  throw new Error(`unexpected model provenance: ${analysis.model}`);
}
if (analysis.items.length === 0 || analysis.items.length > 12) {
  throw new Error(`stored meal fixture produced ${analysis.items.length} meal items`);
}
const totalCalories = analysis.items.reduce((sum, item) => sum + item.calories, 0);
if (!Number.isFinite(totalCalories) || totalCalories < 100 || totalCalories > 3_000) {
  throw new Error(`stored meal fixture produced implausible calories: ${totalCalories}`);
}
console.log(`schemaVersion=${analysis.schemaVersion}`);
console.log(`model=${analysis.model}`);
console.log(`items=${analysis.items.length}`);
console.log(`totalCalories=${totalCalories}`);
console.log('vllm_model_compatibility=passed');
console.log('gateway_http_exercised=false');
console.log('app_attest_exercised=false');
console.log('release_eligible=false');
NODE
