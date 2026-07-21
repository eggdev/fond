# Task 9 — App Attest and Per-Installation Security State

## Threat invariants

- Production has no unauthenticated analysis path and no App Attest bypass. `ENVIRONMENT` is pinned to `production`; local Apple development attestations are accepted only when an explicit local configuration changes it to `development`.
- A key ID must be canonical standard Base64 for exactly 32 bytes before it can select a Durable Object. Every valid key uses `INSTALLATIONS.getByName(keyId)`, so one strongly consistent object owns that installation's security state.
- SQLite stores only installation key material and counters (`keyId`, public key, receipt, sign count, created/last-used timestamps), challenge hash/expiry/consumed time, and request ID/expiry. It never stores a raw challenge, request body, JPEG, hints, assertion, model result, or verifier detail.
- Challenges contain 32 Web Crypto random bytes, expire after five minutes, are persisted only as SHA-256, and are consumed exactly once. Failed attestation burns the challenge.
- Every App Attest route (`/v1/attest/challenge`, `/v1/attest`, and `/v1/analyze`) is protected as its first stateful operation, before body parsing, model access, or any Durable Object lookup, by one Cloudflare Rate Limiting binding keyed only by Cloudflare's authenticated `CF-Connecting-IP`. The routes intentionally share one 20-attempt/60-second budget: a normal fresh installation spends four calls (attestation challenge, attestation, assertion challenge, analysis), leaving room for legitimate retries and shared mobile NAT traffic while bounding random-key permanent-object amplification. Missing/invalid edge IP fails closed; attacker-controlled forwarding headers are ignored.
- Attestation is checked by pinned `node-app-attest` 1.0.1 for Apple's chain, nonce, App ID (`TEAM_IDENTIFIER.BUNDLE_IDENTIFIER`), key ID, and production/development environment. Production rejects development attestations.
- Analysis reconstructs sorted canonical JSON from the validated body, hashes the decoded JPEG independently, rejects body/image hash mismatches, verifies the assertion, conditionally advances a strictly increasing sign count, and conditionally reserves a request ID. Replay, duplicate, and concurrent losers fail before model invocation.
- All route errors and logs are allowlisted metadata only. Bodies, images, hints, assertions, results, and verifier exception details are absent.
- The Swift client stores only the App Attest key ID in a ThisDeviceOnly Keychain item. App Attest owns private key material. The client validates JPEG magic/size, uses CryptoKit SHA-256, signs the same canonical bytes as the Worker, and retries one `key_invalid` recovery cycle only.

## Canonical payload bytes

Sorted UTF-8 fixture shared by Worker and Swift tests:

```json
{"challenge":"challenge-123","hints":"sauce on side","imageSHA256":"0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef","mimeType":"image/jpeg","mode":"meal","requestId":"123e4567-e89b-42d3-a456-426614174000"}
```

SHA-256: `056cd080fec09bdc9a66b45057db5790669b598e7cb4c38a0e55415a26417a45`.

Canonical fields are exactly `challenge`, `hints`, `imageSHA256`, `mimeType`, `mode`, and `requestId`, encoded with sorted keys and without escaped slashes. `hints` is always present: absent hints encode as the literal JSON value `null` in both the signed canonical payload and wire body. The Swift wire body additionally carries `schemaVersion` and `imageBase64`; neither is part of the signed payload.

## TDD evidence

### RED

- Worker App Attest tests initially failed because `appAttest.ts` did not exist; canonical fixture expectations then exposed incorrect expected hashes before going green.
- Replay/security tests initially failed because `InstallationSecurity.ts` did not exist. Route integration subsequently failed with `404` until challenge, attestation, and authenticated analysis routing replaced the Task 8 fail-closed seam.
- Contract migration tests produced 15 failures until `captureMode` was cleanly replaced by signed `mode` and `imageSHA256` became required.
- Swift tests initially failed to compile because the client protocols/types did not exist. A later JPEG-boundary test failed to compile because `.invalidImage` and `.imageTooLarge` did not exist; both failures preceded implementation.
- The pinned production fixture integration first failed on incorrect fixture byte decoding, then demonstrated the adapter's synchronous wrong-App-ID rejection; the test was corrected to exercise the real package contract.
- Review RED: Swift's synthesized `Encodable` omitted `hints` for `nil` (canonical payload was 13 bytes short and the wire key was absent), and a 4,097-code-unit challenge still reached assertion generation. Custom explicit-null encoding and a 4,096 UTF-16-code-unit bound made all three tests green.
- Review RED: a fake denying rate limiter still produced `200` and created a namespace lookup. Routing the Cloudflare binding before `getByName` changed this to a privacy-safe `429` with zero Durable Object/model calls.
- Security re-audit RED: the challenge route returned `429`, but denied fake-limiter requests to attestation and analysis returned `401`, proving those routes reached key handling without the abuse gate. A parameterized three-route test is GREEN only after moving the shared gate ahead of every route body parse and Durable Object/model access.

### GREEN

- Worker: 5 files, 81 tests passed. This includes the pinned real production attestation fixture, wrong-App-ID rejection, and pre-Durable-Object limiting across all three App Attest routes.
- Swift: `AppAttestClientTests`, 12 tests passed with zero failures.
- The brief's `-only-testing:FondTests/Analyzer` command succeeds but discovers zero tests under this XcodeGen project. It was not counted as evidence; `-only-testing:FondTests/AppAttestClientTests` was run and executed all twelve tests.

## Replay, atomicity, and privacy evidence

`MealAnalyzer/test/security.test.ts` covers five-minute expiry, single use, burn-on-failed-attestation, malformed key IDs, invalid App ID, unknown keys, body tampering, decoded-JPEG tampering, repeated sign count, duplicate request ID, exact replay, and two concurrent assertions with exactly one winner. Model request counts prove rejected traffic never reaches the injected model. Route tests prove deterministic namespace selection, missing/invalid header fail-closed behavior, authenticated model invocation, and privacy-safe response/log serialization. Parameterized denial tests cover challenge, attestation, and analysis: each records the Cloudflare connecting IP key, proves a spoofed `X-Forwarded-For` value is ignored, and proves a denied request never calls `INSTALLATIONS.getByName` or the model.

`MealAnalyzer/test/durableObject.test.ts` runs inside the Workers Vitest runtime against a real SQLite-backed Durable Object and asserts the exact three-table schema and hash-only challenge persistence. Conditional SQL writes reserve request IDs and advance sign counts as single atomic operations; RPC methods contain no `await`, so no request interleaving occurs inside either compare/write sequence.

`FondTests/Analyzer/AppAttestClientTests.swift` covers canonical parity including exact `hints:null` bytes, a persisted key, first attestation ordering and storage, assertion headers and exact wire body hashes including a null hints key/value, one-reset retry, second `key_invalid` failure without another reset, unsupported service, timeout/App Attest privacy-safe errors, pre-network JPEG magic/4 MiB enforcement, and rejection of challenges beyond 4,096 UTF-16 code units before assertion generation.

## Verification

- `cd MealAnalyzer && npm test` — **PASS**, 81/81.
- `cd MealAnalyzer && npm run typecheck` — **PASS**.
- `cd MealAnalyzer && npm run types:check` — **PASS**, generated `Env` includes `APP_ATTEST_RATE_LIMITER: RateLimit`.
- `cd MealAnalyzer && npm run dry-run` — **PASS**, `INSTALLATIONS`, `APP_ATTEST_RATE_LIMITER (20 requests/60s)`, and production vars recognized; exited at `--dry-run` with no deployment.
- `xcodebuild test ... -only-testing:FondTests/AppAttestClientTests CODE_SIGNING_ALLOWED=NO` — **PASS**, 12/12 on iPhone 17 Pro simulator.
- `xcodebuild build ... -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO` — **PASS** after the encoding and challenge-bound changes.

No deployment, secret mutation, production access, or bypass was performed.

## Current official source grounding

- Cloudflare Durable Object RPC and deterministic stubs: <https://developers.cloudflare.com/durable-objects/best-practices/create-durable-object-stubs-and-send-requests/>
- Cloudflare SQLite-backed Durable Object storage, strong consistency, input/output gates, synchronous cursor use, and conditional SQL: <https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/>
- Cloudflare Durable Object Vitest integration: <https://developers.cloudflare.com/durable-objects/examples/testing-with-durable-objects/>
- Cloudflare Workers production practices: <https://developers.cloudflare.com/workers/best-practices/workers-best-practices/>
- Cloudflare Workers Rate Limiting binding API, configuration, locality, and eventual-consistency limits: <https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/>
- Apple server validation requirements (challenge, counter, App ID, key): <https://developer.apple.com/documentation/devicecheck/validating-apps-that-connect-to-your-server>
- Apple client key lifecycle and App Attest flow: <https://developer.apple.com/documentation/devicecheck/establishing-your-app-s-integrity>
- Apple `DCAppAttestService`: <https://developer.apple.com/documentation/devicecheck/dcappattestservice>
- Pinned package implementation/types inspected locally: `MealAnalyzer/node_modules/node-app-attest/src/{verifyAttestation,verifyAssertion}.js` and `types/*.d.ts`, version 1.0.1.

## Device and release gap

`xcrun xctrace list devices` found no connected iPhone. Two iPhones were listed offline, so a physical-device App Attest round trip and newly captured Fond fixture could not be run. Simulator tests use injected fakes because App Attest requires supported Apple hardware. Release still requires provisioning `TEAM_IDENTIFIER` (and the existing model API credential) as Worker secrets and performing a signed physical-device staging round trip; this task intentionally did neither.

## Commit

Task 9 implementation: `94f4b7a feat: authenticate meal analysis requests`; first review fixes: `6c0bfab fix: close App Attest security gaps`. The all-route limiter correction is committed separately with this updated report.

## Concerns

- Real cryptographic integration is covered by the pinned package's production App Attest fixture, not a freshly captured Fond device fixture. The absence of a connected device is the only App Attest verification gap.
- `TEAM_IDENTIFIER` is intentionally absent from committed Wrangler vars and fails closed with `503` when missing. It must be supplied as a secret in the release environment.
- The Cloudflare Rate Limiting binding is intentionally a coarse abuse throttle, not exact accounting: counters are per Cloudflare location and eventually consistent. All three App Attest routes deliberately debit the same per-IP budget so no random-key route remains an unmetered Durable Object materialization path. It limits storage amplification without replacing App Attest, challenge single-use, or per-installation replay controls.
