import { Buffer } from "node:buffer";
import { Cause, Effect, Fiber, Layer, Option, Runtime } from "effect";
import { describe, expect, it } from "vitest";

import {
  AppAttestVerifier,
  canonicalAnalyzePayload,
  canonicalBarcodePayload,
  canonicalFoodSearchPayload,
  makeAppAttestVerifierTestLayer,
  sha256Hex,
  type AssertionInput,
  type AttestationInput,
} from "../src/appAttest.js";
import type {
  AnalyzeRequest,
  BarcodeLookupRequest,
  FoodSearchRequest,
} from "../src/contracts.js";
import { AuthorizationRejected, SecurityStateError } from "../src/errors.js";
import {
  APP_ATTEST_RATE_LIMIT_CAPACITY,
  APP_ATTEST_RATE_LIMIT_PERIOD_MILLISECONDS,
  CHALLENGE_TTL_MILLISECONDS,
  InstallationSecurityCore,
  InstallationSecurityCoreLayer,
  REQUEST_ID_TTL_MILLISECONDS,
  SecurityDatabase,
  type InstallationSecurityCoreService,
  type ChallengeRecord,
  type InstallationRecord,
  type SecurityTransaction,
} from "../src/securityCore.js";

const keyId = Buffer.alloc(32, 0x41).toString("base64");
const otherKeyId = Buffer.alloc(32, 0x42).toString("base64");
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]);
const imageBase64 = Buffer.from(jpeg).toString("base64");
const imageSHA256 = sha256Hex(jpeg);
const initialNow = Date.UTC(2026, 6, 21, 12, 0, 0);

type MemoryRateLimit = {
  readonly tokens: number;
  readonly updatedAt: number;
};

type MemoryState = {
  challenges: Map<string, ChallengeRecord>;
  requests: Map<string, number>;
  rateLimits: Map<string, MemoryRateLimit>;
  installation: InstallationRecord | null;
};

function cloneState(state: MemoryState): MemoryState {
  return {
    challenges: new Map(
      [...state.challenges].map(([key, value]) => [key, structuredClone(value)]),
    ),
    requests: new Map(state.requests),
    rateLimits: new Map(
      [...state.rateLimits].map(([key, value]) => [key, structuredClone(value)]),
    ),
    installation:
      state.installation === null ? null : structuredClone(state.installation),
  };
}

function makeMemoryDatabase() {
  let state: MemoryState = {
    challenges: new Map(),
    requests: new Map(),
    rateLimits: new Map(),
    installation: null,
  };

  const transaction: SecurityTransaction = {
    insertChallenge(record) {
      if (state.challenges.has(record.challengeHash)) {
        return false;
      }
      state.challenges.set(record.challengeHash, structuredClone(record));
      return true;
    },
    consumeChallenge(challengeHash, now) {
      const record = state.challenges.get(challengeHash);
      if (record === undefined || record.consumedAt !== null || now >= record.expiresAt) {
        return false;
      }
      state.challenges.set(challengeHash, { ...record, consumedAt: now });
      return true;
    },
    getInstallation(requestedKeyId) {
      return state.installation?.keyId === requestedKeyId
        ? structuredClone(state.installation)
        : null;
    },
    insertInstallation(record) {
      if (state.installation !== null) {
        return false;
      }
      state.installation = structuredClone(record);
      return true;
    },
    reserveRequest(requestId, expiresAt, now) {
      for (const [id, expiry] of state.requests) {
        if (expiry <= now) {
          state.requests.delete(id);
        }
      }
      if (state.requests.has(requestId)) {
        return false;
      }
      state.requests.set(requestId, expiresAt);
      return true;
    },
    consumeRateLimit(scope, keyHash, capacity, refillPerMillisecond, now) {
      const id = `${scope}:${keyHash}`;
      const previous = state.rateLimits.get(id);
      const updatedAt = Math.max(previous?.updatedAt ?? now, now);
      const elapsed = Math.max(0, now - (previous?.updatedAt ?? now));
      const available = Math.min(
        capacity,
        (previous?.tokens ?? capacity) + elapsed * refillPerMillisecond,
      );
      const allowed = available >= 1;
      state.rateLimits.set(id, {
        tokens: allowed ? available - 1 : available,
        updatedAt,
      });
      return allowed;
    },
    advanceSignCount(requestedKeyId, expectedSignCount, nextSignCount, lastUsedAt) {
      if (
        state.installation?.keyId !== requestedKeyId ||
        state.installation.signCount !== expectedSignCount
      ) {
        return false;
      }
      state.installation = {
        ...state.installation,
        signCount: nextSignCount,
        lastUsedAt,
      };
      return true;
    },
  };

  const layer = Layer.succeed(
    SecurityDatabase,
    SecurityDatabase.of({
      transaction: <A>(operation: (database: SecurityTransaction) => A) =>
        Effect.suspend(() => {
          const snapshot = cloneState(state);
          return Effect.try({
            try: () => operation(transaction),
            catch: () => {
              state = snapshot;
              return new SecurityStateError("SECURITY_TRANSACTION_FAILED");
            },
          }).pipe(Effect.uninterruptible);
        }),
      checkHealth: Effect.void,
      purgeInactiveInstallations: () => Effect.succeed(0),
    }),
  );

  return {
    layer,
    snapshot: () => cloneState(state),
  };
}

class DeterministicVerifier {
  readonly attestationInputs: AttestationInput[] = [];
  readonly assertionInputs: AssertionInput[] = [];

  readonly layer = makeAppAttestVerifierTestLayer({
    verifyAttestation: (input) => {
      this.attestationInputs.push(input);
      if (Buffer.from(input.attestation).toString("utf8") !== `attest:${input.keyId}`) {
        return Effect.fail(new AuthorizationRejected("attestation_invalid"));
      }
      return Effect.succeed({
        keyId: input.keyId,
        publicKey: `public:${input.keyId}`,
        receipt: "receipt",
      });
    },
    verifyAssertion: (input) => {
      this.assertionInputs.push(input);
      const [countText, payloadHash] = Buffer.from(input.assertion)
        .toString("utf8")
        .split(":", 2);
      const signCount = Number(countText);
      if (
        !Number.isSafeInteger(signCount) ||
        signCount <= input.signCount ||
        payloadHash !== sha256Hex(input.payload)
      ) {
        return Effect.fail(new AuthorizationRejected("assertion_invalid"));
      }
      return Effect.succeed({ signCount });
    },
  });
}

function analyzeRequest(overrides: Partial<AnalyzeRequest> = {}): AnalyzeRequest {
  return {
    schemaVersion: 3,
    requestId: "123e4567-e89b-42d3-a456-426614174000",
    mode: "meal",
    imageBase64,
    mimeType: "image/jpeg",
    imageSHA256,
    hints: null,
    challenge: "replaced-by-helper",
    ...overrides,
  };
}

function assertionFor(request: AnalyzeRequest, signCount: number): Uint8Array {
  const payload = canonicalAnalyzePayload({
    requestId: request.requestId,
    mode: request.mode,
    mimeType: request.mimeType,
    imageSHA256: request.imageSHA256,
    hints: request.hints,
    challenge: request.challenge,
  });
  return Buffer.from(`${signCount}:${sha256Hex(payload)}`, "utf8");
}

interface TestHarness {
  readonly database: {
    readonly layer: Layer.Layer<SecurityDatabase>;
    readonly snapshot: () => MemoryState;
  };
  readonly verifier: DeterministicVerifier;
  readonly layer: Layer.Layer<InstallationSecurityCore>;
  readonly advance: (milliseconds: number) => void;
}

function makeHarness(): TestHarness {
  let now = initialNow;
  let entropyByte = 0;
  const database = makeMemoryDatabase();
  const verifier = new DeterministicVerifier();
  const dependencies = Layer.merge(database.layer, verifier.layer);
  const layer = InstallationSecurityCoreLayer({
    now: () => now,
    randomBytes: (length) => {
      entropyByte += 1;
      return new Uint8Array(length).fill(entropyByte);
    },
  }).pipe(Layer.provide(dependencies));

  return {
    database,
    verifier,
    layer,
    advance(milliseconds: number) {
      now += milliseconds;
    },
  };
}

function runCore<A, E>(
  harness: TestHarness,
  use: (security: InstallationSecurityCoreService) => Effect.Effect<A, E>,
): Promise<A> {
  return Effect.runPromise(
    Effect.gen(function* () {
      const security = yield* InstallationSecurityCore;
      return yield* use(security);
    }).pipe(Effect.provide(harness.layer)),
  );
}

async function issueChallenge(harness: TestHarness, requestedKeyId = keyId) {
  return runCore(harness, (security) => security.issueChallenge(requestedKeyId));
}

async function attest(harness: TestHarness, requestedKeyId = keyId) {
  const issued = await issueChallenge(harness, requestedKeyId);
  await runCore(harness, (security) =>
    security.attest({
      keyId: requestedKeyId,
      challenge: issued.challenge,
      attestation: Buffer.from(`attest:${requestedKeyId}`, "utf8"),
    }),
  );
}

async function authorize(
  harness: TestHarness,
  signCount: number,
  overrides: Partial<AnalyzeRequest> = {},
): Promise<AnalyzeRequest> {
  const challenge = (await issueChallenge(harness)).challenge;
  const request = analyzeRequest({ challenge, ...overrides });
  await runCore(harness, (security) =>
    security.authorizeAnalyze({
      keyId,
      assertion: assertionFor(request, signCount),
      request,
    }),
  );
  return request;
}

async function authorizationFailure<A>(effect: Promise<A>) {
  try {
    await effect;
    return expect.fail("expected authorization failure");
  } catch (failure) {
    if (failure instanceof AuthorizationRejected) {
      return failure;
    }
    if (Runtime.isFiberFailure(failure)) {
      const typedFailure = Cause.failureOption(
        failure[Runtime.FiberFailureCauseId],
      );
      if (
        Option.isSome(typedFailure) &&
        typedFailure.value instanceof AuthorizationRejected
      ) {
        return typedFailure.value;
      }
    }
    return expect.fail("unexpected failure type");
  }
}

describe("SecurityDatabase transaction contract", () => {
  it("rolls back every mutation when the synchronous operation fails", async () => {
    const database = makeMemoryDatabase();
    const failure = await Effect.runPromise(
      Effect.gen(function* () {
        const service = yield* SecurityDatabase;
        return yield* Effect.flip(
          service.transaction((transaction) => {
            transaction.insertChallenge({
              challengeHash: "private-hash",
              expiresAt: initialNow + 1,
              consumedAt: null,
            });
            throw new SecurityStateError("SECURITY_TRANSACTION_FAILED");
          }),
        );
      }).pipe(Effect.provide(database.layer)),
    );

    expect(failure).toMatchObject({
      _tag: "SecurityStateError",
      code: "SECURITY_TRANSACTION_FAILED",
      status: 500,
    });
    expect(database.snapshot().challenges).toHaveLength(0);
  });

  it("commits atomically before a waiting fiber can be interrupted", async () => {
    const database = makeMemoryDatabase();
    const committed = await Effect.runPromise(
      Effect.gen(function* () {
        const service = yield* SecurityDatabase;
        const fiber = yield* Effect.fork(
          service
            .transaction((transaction) =>
              transaction.insertChallenge({
                challengeHash: "committed-hash",
                expiresAt: initialNow + 1,
                consumedAt: null,
              }),
            )
            .pipe(Effect.zipRight(Effect.never)),
        );
        yield* Effect.yieldNow();
        const transactionCommitted = database
          .snapshot()
          .challenges.has("committed-hash");
        yield* Fiber.interrupt(fiber);
        return transactionCommitted;
      }).pipe(Effect.provide(database.layer)),
    );

    expect(committed).toBe(true);
  });
});

describe("InstallationSecurityCore Effect service", () => {
  it("exposes Effect-returning methods from its Layer", async () => {
    const harness = makeHarness();
    await Effect.runPromise(
      Effect.gen(function* () {
        const security = yield* InstallationSecurityCore;
        expect(Effect.isEffect(security.issueChallenge(keyId))).toBe(true);
        expect(
          Effect.isEffect(
            security.attest({ keyId, challenge: "challenge", attestation: Uint8Array.of(1) }),
          ),
        ).toBe(true);
        expect(
          Effect.isEffect(
            security.authorizeAnalyze({
              keyId,
              assertion: Uint8Array.of(1),
              request: analyzeRequest(),
            }),
          ),
        ).toBe(true);
        expect(
          Effect.isEffect(
            security.authorizeBarcode({
              keyId,
              assertion: Uint8Array.of(1),
              request: {
                schemaVersion: 1,
                requestId: "123e4567-e89b-42d3-a456-426614174009",
                barcode: "3017620422003",
                challenge: "challenge",
              },
            }),
          ),
        ).toBe(true);
      }).pipe(Effect.provide(harness.layer)),
    );
  });

  it("authorizes the canonical barcode payload through the same replay controls", async () => {
    const harness = makeHarness();
    await attest(harness);
    const request: BarcodeLookupRequest = {
      schemaVersion: 1,
      requestId: "123e4567-e89b-42d3-a456-426614174009",
      barcode: "3017620422003",
      challenge: (await issueChallenge(harness)).challenge,
    };
    const payload = canonicalBarcodePayload({
      requestId: request.requestId,
      barcode: request.barcode,
      challenge: request.challenge,
    });

    await runCore(harness, (security) =>
      security.authorizeBarcode({
        keyId,
        assertion: Buffer.from(`1:${sha256Hex(payload)}`, "utf8"),
        request,
      }),
    );

    expect(harness.verifier.assertionInputs).toHaveLength(1);
    expect(harness.verifier.assertionInputs[0]?.payload).toEqual(payload);
    expect(harness.database.snapshot().installation?.signCount).toBe(1);
    expect(harness.database.snapshot().requests.has(request.requestId)).toBe(true);
  });

  it("authorizes the canonical food search payload and burns the challenge once", async () => {
    const harness = makeHarness();
    await attest(harness);
    const request: FoodSearchRequest = {
      schemaVersion: 1,
      requestId: "123E4567-E89B-42D3-A456-426614174010",
      query: "chicken thigh",
      challenge: (await issueChallenge(harness)).challenge,
    };
    const payload = canonicalFoodSearchPayload({
      requestId: request.requestId,
      query: request.query,
      challenge: request.challenge,
    });
    expect(new TextDecoder().decode(payload)).toBe(
      JSON.stringify({
        challenge: request.challenge,
        query: "chicken thigh",
        requestId: "123e4567-e89b-42d3-a456-426614174010",
      }),
    );

    await runCore(harness, (security) =>
      security.authorizeFoodSearch({
        keyId,
        assertion: Buffer.from(`1:${sha256Hex(payload)}`, "utf8"),
        request,
      }),
    );

    expect(harness.verifier.assertionInputs).toHaveLength(1);
    expect(harness.verifier.assertionInputs[0]?.payload).toEqual(payload);
    expect(harness.database.snapshot().installation?.signCount).toBe(1);
    expect(harness.database.snapshot().requests.has(request.requestId)).toBe(true);

    const replayed = await authorizationFailure(
      runCore(harness, (security) =>
        security.authorizeFoodSearch({
          keyId,
          assertion: Buffer.from(`2:${sha256Hex(payload)}`, "utf8"),
          request,
        }),
      ),
    );
    expect(replayed.code).toBe("challenge_invalid");
    expect(harness.database.snapshot().installation?.signCount).toBe(1);
  });

  it("enforces the inherited twenty-request global ingress budget", async () => {
    const harness = makeHarness();
    for (let index = 0; index < APP_ATTEST_RATE_LIMIT_CAPACITY; index += 1) {
      await runCore(harness, (security) => security.enforceRateLimit);
    }

    const rejected = await authorizationFailure(
      runCore(harness, (security) => security.enforceRateLimit),
    );
    expect(rejected.code).toBe("rate_limited");

    harness.advance(
      APP_ATTEST_RATE_LIMIT_PERIOD_MILLISECONDS /
        APP_ATTEST_RATE_LIMIT_CAPACITY,
    );
    await expect(
      runCore(harness, (security) => security.enforceRateLimit),
    ).resolves.toBeUndefined();
  });

  it("stores only a challenge hash and expires it after exactly five minutes", async () => {
    const harness = makeHarness();
    const issued = await issueChallenge(harness);
    const [stored] = [...harness.database.snapshot().challenges.values()];

    expect(issued.expiresAt).toBe(initialNow + CHALLENGE_TTL_MILLISECONDS);
    expect(stored?.challengeHash).toBe(sha256Hex(Buffer.from(issued.challenge, "utf8")));
    expect(JSON.stringify(stored)).not.toContain(issued.challenge);

    harness.advance(CHALLENGE_TTL_MILLISECONDS);
    const failure = await authorizationFailure(
      runCore(harness, (security) =>
        security.attest({
          keyId,
          challenge: issued.challenge,
          attestation: Buffer.from(`attest:${keyId}`),
        }),
      ),
    );
    expect(failure.code).toBe("challenge_invalid");
  });

  it("consumes a challenge exactly once when attestation verification fails", async () => {
    const harness = makeHarness();
    const issued = await issueChallenge(harness);

    const first = await authorizationFailure(
      runCore(harness, (security) =>
        security.attest({
          keyId,
          challenge: issued.challenge,
          attestation: Buffer.from("wrong-app"),
        }),
      ),
    );
    const second = await authorizationFailure(
      runCore(harness, (security) =>
        security.attest({
          keyId,
          challenge: issued.challenge,
          attestation: Buffer.from(`attest:${keyId}`),
        }),
      ),
    );

    expect(first.code).toBe("attestation_invalid");
    expect(second.code).toBe("challenge_invalid");
  });

  it("rejects malformed key identifiers before state is allocated", async () => {
    const harness = makeHarness();
    const failure = await authorizationFailure(
      issueChallenge(harness, "../../not-an-app-attest-key"),
    );

    expect(failure.code).toBe("key_invalid");
    expect(harness.database.snapshot().challenges).toHaveLength(0);
  });

  it("stores verified key material only", async () => {
    const harness = makeHarness();
    await attest(harness);

    expect(harness.database.snapshot().installation).toEqual({
      keyId,
      publicKey: `public:${keyId}`,
      receipt: "receipt",
      signCount: 0,
      createdAt: initialNow,
      lastUsedAt: initialNow,
    });
  });

  it("rejects an unknown key before assertion verification", async () => {
    const harness = makeHarness();
    const challenge = (await issueChallenge(harness, otherKeyId)).challenge;
    const request = analyzeRequest({ challenge });
    const failure = await authorizationFailure(
      runCore(harness, (security) =>
        security.authorizeAnalyze({
          keyId: otherKeyId,
          assertion: assertionFor(request, 1),
          request,
        }),
      ),
    );

    expect(failure.code).toBe("key_invalid");
    expect(harness.verifier.assertionInputs).toHaveLength(0);
  });

  it("rejects canonical body tampering", async () => {
    const harness = makeHarness();
    await attest(harness);
    const challenge = (await issueChallenge(harness)).challenge;
    const original = analyzeRequest({ challenge, hints: "dressing" });
    const tampered = { ...original, hints: "no dressing" };

    const failure = await authorizationFailure(
      runCore(harness, (security) =>
        security.authorizeAnalyze({
          keyId,
          assertion: assertionFor(original, 1),
          request: tampered,
        }),
      ),
    );
    expect(failure.code).toBe("assertion_invalid");
  });

  it("authorizes a signed text-only meal without decoding image bytes", async () => {
    const harness = makeHarness();
    await attest(harness);

    await authorize(harness, 1, {
      imageBase64: null,
      mimeType: null,
      imageSHA256: null,
      hints: "Lunch: lentil soup and toast",
    });

    expect(harness.verifier.assertionInputs).toHaveLength(1);
    expect(harness.database.snapshot().installation?.signCount).toBe(1);
    expect(harness.database.snapshot().requests.size).toBe(1);
  });

  it("rejects JPEG bytes that do not match the signed image hash", async () => {
    const harness = makeHarness();
    await attest(harness);
    const challenge = (await issueChallenge(harness)).challenge;
    const original = analyzeRequest({ challenge });
    const tampered = {
      ...original,
      imageBase64: Buffer.from([0xff, 0xd8, 0xff, 0x00]).toString("base64"),
    };

    const failure = await authorizationFailure(
      runCore(harness, (security) =>
        security.authorizeAnalyze({
          keyId,
          assertion: assertionFor(original, 1),
          request: tampered,
        }),
      ),
    );
    expect(failure.code).toBe("image_hash_mismatch");
    expect(harness.verifier.assertionInputs).toHaveLength(0);
  });

  it("atomically rejects a repeated assertion counter", async () => {
    const harness = makeHarness();
    await attest(harness);
    await authorize(harness, 1);
    const challenge = (await issueChallenge(harness)).challenge;
    const request = analyzeRequest({
      challenge,
      requestId: "123e4567-e89b-42d3-a456-426614174001",
    });

    const failure = await authorizationFailure(
      runCore(harness, (security) =>
        security.authorizeAnalyze({
          keyId,
          assertion: assertionFor(request, 1),
          request,
        }),
      ),
    );
    expect(failure.code).toBe("assertion_invalid");
    expect(harness.database.snapshot().installation?.signCount).toBe(1);
  });

  it("reserves duplicate request IDs before assertion verification", async () => {
    const harness = makeHarness();
    await attest(harness);
    await authorize(harness, 1);
    const challenge = (await issueChallenge(harness)).challenge;
    const request = analyzeRequest({ challenge });

    const failure = await authorizationFailure(
      runCore(harness, (security) =>
        security.authorizeAnalyze({
          keyId,
          assertion: assertionFor(request, 2),
          request,
        }),
      ),
    );
    expect(failure.code).toBe("replay_detected");
    expect(harness.verifier.assertionInputs).toHaveLength(1);
    expect(
      harness.database.snapshot().requests.get(request.requestId),
    ).toBe(initialNow + REQUEST_ID_TTL_MILLISECONDS);
  });

  it("rejects an exact replay at the consumed challenge", async () => {
    const harness = makeHarness();
    await attest(harness);
    const request = await authorize(harness, 1);

    const failure = await authorizationFailure(
      runCore(harness, (security) =>
        security.authorizeAnalyze({
          keyId,
          assertion: assertionFor(request, 1),
          request,
        }),
      ),
    );
    expect(failure.code).toBe("challenge_invalid");
  });

  it("serializes two concurrent counters so only one winner advances", async () => {
    const harness = makeHarness();
    await attest(harness);
    const first = analyzeRequest({
      challenge: (await issueChallenge(harness)).challenge,
      requestId: "123e4567-e89b-42d3-a456-426614174001",
    });
    const second = analyzeRequest({
      challenge: (await issueChallenge(harness)).challenge,
      requestId: "123e4567-e89b-42d3-a456-426614174002",
    });

    const exits = await Promise.all(
      [first, second].map((request) =>
        Effect.runPromiseExit(
          Effect.gen(function* () {
            const security = yield* InstallationSecurityCore;
            yield* security.authorizeAnalyze({
              keyId,
              assertion: assertionFor(request, 1),
              request,
            });
          }).pipe(Effect.provide(harness.layer)),
        ),
      ),
    );

    expect(exits.filter((exit) => exit._tag === "Success")).toHaveLength(1);
    expect(exits.filter((exit) => exit._tag === "Failure")).toHaveLength(1);
    expect(harness.database.snapshot().installation?.signCount).toBe(1);
  });
});
