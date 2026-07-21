import { Buffer } from "node:buffer";
import { describe, expect, it } from "vitest";

import {
  canonicalAnalyzePayload,
  sha256Hex,
  type AppAttestVerifier,
  type AssertionInput,
  type AttestationInput,
} from "../src/appAttest.js";
import type { AnalyzeRequestV1, MealAnalysisV1 } from "../src/contracts.js";
import {
  InstallationSecurityCore,
  SecurityError,
  type AnalyzeAuthorizationRequest,
  type AttestRequest,
  type Challenge,
  type ChallengeRecord,
  type InstallationRecord,
  type SecurityDatabase,
  type SecurityErrorCode,
  type SecurityRPCResult,
} from "../src/InstallationSecurity.js";
import {
  type AppAttestRateLimiter,
  createTestWorker,
  type InstallationSecurityNamespace,
  type InstallationSecurityRPC,
  type PrivacySafeLogger,
  type VisionModel,
} from "../src/index.js";

const keyId = Buffer.alloc(32, 0x41).toString("base64");
const otherKeyId = Buffer.alloc(32, 0x42).toString("base64");
const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]);
const imageBase64 = Buffer.from(jpeg).toString("base64");
const imageSHA256 = sha256Hex(jpeg);
const initialNow = Date.UTC(2026, 6, 21, 12, 0, 0);

class MemorySecurityDatabase implements SecurityDatabase {
  readonly challenges = new Map<string, ChallengeRecord>();
  readonly requests = new Map<string, number>();
  installation: InstallationRecord | null = null;

  insertChallenge(record: ChallengeRecord): void {
    if (this.challenges.has(record.challengeHash)) {
      throw new Error("duplicate challenge");
    }
    this.challenges.set(record.challengeHash, structuredClone(record));
  }

  consumeChallenge(challengeHash: string, now: number): boolean {
    const record = this.challenges.get(challengeHash);
    if (record === undefined || record.consumedAt !== null || now >= record.expiresAt) {
      return false;
    }
    record.consumedAt = now;
    return true;
  }

  getInstallation(requestedKeyId: string): InstallationRecord | null {
    return this.installation?.keyId === requestedKeyId
      ? structuredClone(this.installation)
      : null;
  }

  insertInstallation(record: InstallationRecord): boolean {
    if (this.installation !== null) {
      return false;
    }
    this.installation = structuredClone(record);
    return true;
  }

  reserveRequest(requestId: string, expiresAt: number, now: number): boolean {
    for (const [id, expiry] of this.requests) {
      if (expiry <= now) this.requests.delete(id);
    }
    if (this.requests.has(requestId)) return false;
    this.requests.set(requestId, expiresAt);
    return true;
  }

  advanceSignCount(
    requestedKeyId: string,
    expectedSignCount: number,
    nextSignCount: number,
    lastUsedAt: number,
  ): boolean {
    if (
      this.installation?.keyId !== requestedKeyId ||
      this.installation.signCount !== expectedSignCount
    ) {
      return false;
    }
    this.installation.signCount = nextSignCount;
    this.installation.lastUsedAt = lastUsedAt;
    return true;
  }
}

class DeterministicVerifier implements AppAttestVerifier {
  readonly attestationInputs: AttestationInput[] = [];
  readonly assertionInputs: AssertionInput[] = [];

  verifyAttestation(input: AttestationInput) {
    this.attestationInputs.push(input);
    if (Buffer.from(input.attestation).toString("utf8") !== `attest:${input.keyId}`) {
      throw new Error("invalid App ID hash");
    }
    return {
      keyId: input.keyId,
      publicKey: `public:${input.keyId}`,
      receipt: "receipt",
    };
  }

  verifyAssertion(input: AssertionInput) {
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
      throw new Error("invalid assertion");
    }
    return { signCount };
  }
}

function analyzeRequest(
  overrides: Partial<AnalyzeRequestV1> = {},
): AnalyzeRequestV1 {
  return {
    schemaVersion: 1,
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

function assertionFor(request: AnalyzeRequestV1, signCount: number): Uint8Array {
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

function makeHarness() {
  let now = initialNow;
  let entropyByte = 0;
  const database = new MemorySecurityDatabase();
  const verifier = new DeterministicVerifier();
  const security = new InstallationSecurityCore(database, verifier, {
    now: () => now,
    randomBytes: (length) => {
      entropyByte += 1;
      return new Uint8Array(length).fill(entropyByte);
    },
  });
  return {
    database,
    verifier,
    security,
    advance(milliseconds: number) {
      now += milliseconds;
    },
  };
}

function attest(harness: ReturnType<typeof makeHarness>, requestedKeyId = keyId): void {
  const issued = harness.security.issueChallenge(requestedKeyId);
  harness.security.attest({
    keyId: requestedKeyId,
    challenge: issued.challenge,
    attestation: Buffer.from(`attest:${requestedKeyId}`, "utf8"),
  });
}

function authorize(
  harness: ReturnType<typeof makeHarness>,
  signCount: number,
  overrides: Partial<AnalyzeRequestV1> = {},
): AnalyzeRequestV1 {
  const challenge = harness.security.issueChallenge(keyId).challenge;
  const request = analyzeRequest({ challenge, ...overrides });
  harness.security.authorizeAnalyze({
    keyId,
    assertion: assertionFor(request, signCount),
    request,
  });
  return request;
}

function expectSecurityCode(action: () => unknown, code: string): void {
  expect(action).toThrow(expect.objectContaining({ code }));
}

describe("per-installation challenge state", () => {
  it("stores only a challenge hash and expires it after exactly five minutes", () => {
    const harness = makeHarness();
    const issued = harness.security.issueChallenge(keyId);
    const [stored] = [...harness.database.challenges.values()];

    expect(issued.expiresAt).toBe(initialNow + 5 * 60 * 1_000);
    expect(stored?.challengeHash).toBe(sha256Hex(Buffer.from(issued.challenge, "utf8")));
    expect(JSON.stringify(stored)).not.toContain(issued.challenge);

    harness.advance(5 * 60 * 1_000);
    expectSecurityCode(
      () =>
        harness.security.attest({
          keyId,
          challenge: issued.challenge,
          attestation: Buffer.from(`attest:${keyId}`),
        }),
      "challenge_invalid",
    );
  });

  it("consumes a challenge exactly once even when attestation verification fails", () => {
    const harness = makeHarness();
    const issued = harness.security.issueChallenge(keyId);

    expectSecurityCode(
      () =>
        harness.security.attest({
          keyId,
          challenge: issued.challenge,
          attestation: Buffer.from("wrong-app"),
        }),
      "attestation_invalid",
    );
    expectSecurityCode(
      () =>
        harness.security.attest({
          keyId,
          challenge: issued.challenge,
          attestation: Buffer.from(`attest:${keyId}`),
        }),
      "challenge_invalid",
    );
  });

  it("rejects malformed key identifiers before state is allocated", () => {
    const harness = makeHarness();
    expectSecurityCode(
      () => harness.security.issueChallenge("../../not-an-app-attest-key"),
      "key_invalid",
    );
    expect(harness.database.challenges.size).toBe(0);
  });
});

describe("attestation", () => {
  it("rejects an invalid Apple App ID result and stores verified key material only", () => {
    const harness = makeHarness();
    const badChallenge = harness.security.issueChallenge(keyId).challenge;
    expectSecurityCode(
      () =>
        harness.security.attest({
          keyId,
          challenge: badChallenge,
          attestation: Buffer.from("invalid-app-id"),
        }),
      "attestation_invalid",
    );

    attest(harness);
    expect(harness.database.installation).toEqual({
      keyId,
      publicKey: `public:${keyId}`,
      receipt: "receipt",
      signCount: 0,
      createdAt: initialNow,
      lastUsedAt: initialNow,
    });
  });
});

describe("assertion replay and tamper protection", () => {
  it("rejects an unknown key before assertion verification", () => {
    const harness = makeHarness();
    const challenge = harness.security.issueChallenge(otherKeyId).challenge;
    const request = analyzeRequest({ challenge });
    expectSecurityCode(
      () =>
        harness.security.authorizeAnalyze({
          keyId: otherKeyId,
          assertion: assertionFor(request, 1),
          request,
        }),
      "key_invalid",
    );
    expect(harness.verifier.assertionInputs).toHaveLength(0);
  });

  it("rejects canonical body tampering", () => {
    const harness = makeHarness();
    attest(harness);
    const challenge = harness.security.issueChallenge(keyId).challenge;
    const original = analyzeRequest({ challenge, hints: "dressing" });
    const tampered = { ...original, hints: "no dressing" };

    expectSecurityCode(
      () =>
        harness.security.authorizeAnalyze({
          keyId,
          assertion: assertionFor(original, 1),
          request: tampered,
        }),
      "assertion_invalid",
    );
  });

  it("rejects JPEG bytes that do not match the signed image hash", () => {
    const harness = makeHarness();
    attest(harness);
    const challenge = harness.security.issueChallenge(keyId).challenge;
    const original = analyzeRequest({ challenge });
    const tampered = {
      ...original,
      imageBase64: Buffer.from([0xff, 0xd8, 0xff, 0x00]).toString("base64"),
    };

    expectSecurityCode(
      () =>
        harness.security.authorizeAnalyze({
          keyId,
          assertion: assertionFor(original, 1),
          request: tampered,
        }),
      "image_hash_mismatch",
    );
    expect(harness.verifier.assertionInputs).toHaveLength(0);
  });

  it("atomically rejects a repeated assertion counter", () => {
    const harness = makeHarness();
    attest(harness);
    authorize(harness, 1);

    const challenge = harness.security.issueChallenge(keyId).challenge;
    const request = analyzeRequest({
      challenge,
      requestId: "123e4567-e89b-42d3-a456-426614174001",
    });
    expectSecurityCode(
      () =>
        harness.security.authorizeAnalyze({
          keyId,
          assertion: assertionFor(request, 1),
          request,
        }),
      "assertion_invalid",
    );
    expect(harness.database.installation?.signCount).toBe(1);
  });

  it("reserves duplicate request IDs before assertion verification", () => {
    const harness = makeHarness();
    attest(harness);
    authorize(harness, 1);

    const challenge = harness.security.issueChallenge(keyId).challenge;
    const request = analyzeRequest({ challenge });
    expectSecurityCode(
      () =>
        harness.security.authorizeAnalyze({
          keyId,
          assertion: assertionFor(request, 2),
          request,
        }),
      "replay_detected",
    );
    expect(harness.verifier.assertionInputs).toHaveLength(1);
  });

  it("rejects an exact replay", () => {
    const harness = makeHarness();
    attest(harness);
    const request = authorize(harness, 1);

    expectSecurityCode(
      () =>
        harness.security.authorizeAnalyze({
          keyId,
          assertion: assertionFor(request, 1),
          request,
        }),
      "challenge_invalid",
    );
  });

  it("serializes two concurrent assertions so only one counter winner succeeds", async () => {
    const harness = makeHarness();
    attest(harness);
    const first = analyzeRequest({
      challenge: harness.security.issueChallenge(keyId).challenge,
      requestId: "123e4567-e89b-42d3-a456-426614174001",
    });
    const second = analyzeRequest({
      challenge: harness.security.issueChallenge(keyId).challenge,
      requestId: "123e4567-e89b-42d3-a456-426614174002",
    });

    const results = await Promise.allSettled(
      [first, second].map(async (request) =>
        harness.security.authorizeAnalyze({
          keyId,
          assertion: assertionFor(request, 1),
          request,
        }),
      ),
    );

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);
    expect(harness.database.installation?.signCount).toBe(1);
  });
});

export const successfulAnalysis: MealAnalysisV1 = {
  schemaVersion: 1,
  model: "gpt-4.1-mini",
  items: [],
  nutritionLabel: null,
  calorieRange: { lower: 0, upper: 0 },
  clarificationPrompts: [],
};

function rpcResult<T>(operation: () => T): SecurityRPCResult<T> {
  try {
    return { ok: true, value: operation() };
  } catch (error) {
    if (error instanceof SecurityError) {
      return { ok: false, error: { code: error.code, status: error.status } };
    }
    return {
      ok: false,
      error: { code: "internal_error" satisfies SecurityErrorCode, status: 500 },
    };
  }
}

class CoreRPCStub implements InstallationSecurityRPC {
  constructor(private readonly core: InstallationSecurityCore) {}

  async issueChallenge(requestedKeyId: string): Promise<SecurityRPCResult<Challenge>> {
    return rpcResult(() => this.core.issueChallenge(requestedKeyId));
  }

  async attest(input: AttestRequest): Promise<SecurityRPCResult> {
    return rpcResult(() => {
      this.core.attest(input);
      return undefined;
    });
  }

  async authorizeAnalyze(
    input: AnalyzeAuthorizationRequest,
  ): Promise<SecurityRPCResult> {
    return rpcResult(() => {
      this.core.authorizeAnalyze(input);
      return undefined;
    });
  }
}

class RecordingNamespace implements InstallationSecurityNamespace {
  readonly names: string[] = [];

  constructor(private readonly stub: InstallationSecurityRPC) {}

  getByName(name: string): InstallationSecurityRPC {
    this.names.push(name);
    return this.stub;
  }
}

class RecordingRateLimiter implements AppAttestRateLimiter {
  readonly keys: string[] = [];

  constructor(private readonly success: boolean) {}

  async limit(input: { key: string }): Promise<{ success: boolean }> {
    this.keys.push(input.key);
    return { success: this.success };
  }
}

class RecordingModel implements VisionModel {
  readonly requests: AnalyzeRequestV1[] = [];

  async analyze(request: AnalyzeRequestV1): Promise<MealAnalysisV1> {
    this.requests.push(request);
    return successfulAnalysis;
  }
}

async function postJSON(
  worker: { fetch(request: Request): Promise<Response> },
  path: string,
  body: unknown,
  headers: HeadersInit = {},
): Promise<Response> {
  return worker.fetch(
    new Request(`https://meal-analyzer.test${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "cf-connecting-ip": "203.0.113.10",
        ...headers,
      },
      body: JSON.stringify(body),
    }),
  );
}

async function establishRouteAttestation(
  worker: { fetch(request: Request): Promise<Response> },
): Promise<void> {
  const challengeResponse = await postJSON(worker, "/v1/attest/challenge", { keyId });
  const issued = (await challengeResponse.json()) as Challenge;
  const attestationResponse = await postJSON(worker, "/v1/attest", {
    keyId,
    challenge: issued.challenge,
    attestation: Buffer.from(`attest:${keyId}`).toString("base64"),
  });
  expect(challengeResponse.status).toBe(200);
  expect(attestationResponse.status).toBe(204);
}

describe("authenticated routes", () => {
  it("routes every key through its deterministic installation name and authorizes analysis", async () => {
    const harness = makeHarness();
    const namespace = new RecordingNamespace(new CoreRPCStub(harness.security));
    const model = new RecordingModel();
    const worker = createTestWorker(model, namespace);
    await establishRouteAttestation(worker);

    const challengeResponse = await postJSON(worker, "/v1/attest/challenge", { keyId });
    const issued = (await challengeResponse.json()) as Challenge;
    const body = analyzeRequest({ challenge: issued.challenge });
    const response = await postJSON(worker, "/v1/analyze", body, {
      "x-app-attest-key-id": keyId,
      "x-app-attest-assertion": Buffer.from(assertionFor(body, 1)).toString("base64"),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(successfulAnalysis);
    expect(model.requests).toEqual([body]);
    expect(namespace.names).toEqual([keyId, keyId, keyId, keyId]);
  });

  it("fails closed before the model when assertion headers or keys are invalid", async () => {
    const harness = makeHarness();
    const namespace = new RecordingNamespace(new CoreRPCStub(harness.security));
    const model = new RecordingModel();
    const worker = createTestWorker(model, namespace);

    const missingHeaders = await postJSON(worker, "/v1/analyze", analyzeRequest());
    const malformedKey = await postJSON(
      worker,
      "/v1/attest/challenge",
      { keyId: "not-a-key" },
    );

    expect(missingHeaders.status).toBe(401);
    expect(malformedKey.status).toBe(401);
    expect(model.requests).toHaveLength(0);
    expect(namespace.names).toHaveLength(0);
  });

  it.each([
    {
      name: "challenge",
      path: "/v1/attest/challenge",
      body: { keyId },
      headers: {} as HeadersInit,
    },
    {
      name: "attestation",
      path: "/v1/attest",
      body: {
        keyId,
        challenge: "private-route-body",
        attestation: Buffer.from("private-route-body").toString("base64"),
      },
      headers: {} as HeadersInit,
    },
    {
      name: "analysis",
      path: "/v1/analyze",
      body: analyzeRequest({ hints: "private-route-body" }),
      headers: {
        "x-app-attest-key-id": keyId,
        "x-app-attest-assertion": Buffer.from("private-route-body").toString("base64"),
      } as HeadersInit,
    },
  ])(
    "rate limits $name by Cloudflare connecting IP before any Durable Object lookup",
    async ({ path, body, headers }) => {
      const harness = makeHarness();
      const namespace = new RecordingNamespace(new CoreRPCStub(harness.security));
      const model = new RecordingModel();
      const limiter = new RecordingRateLimiter(false);
      const events: unknown[] = [];
      const logger: PrivacySafeLogger = { error: (event) => events.push(event) };
      const attackerHeader = "private-attacker-forwarded-address";
      const response = await postJSON(
        createTestWorker(model, namespace, logger, limiter),
        path,
        body,
        {
          ...headers,
          "cf-connecting-ip": "198.51.100.42",
          "x-forwarded-for": attackerHeader,
        },
      );
      const serialized = JSON.stringify(await response.json());

      expect(response.status).toBe(429);
      expect(serialized).toContain("rate_limited");
      expect(serialized).not.toContain(keyId);
      expect(serialized).not.toContain("private-route-body");
      expect(serialized).not.toContain("198.51.100.42");
      expect(serialized).not.toContain(attackerHeader);
      expect(limiter.keys).toEqual(["198.51.100.42"]);
      expect(namespace.names).toHaveLength(0);
      expect(model.requests).toHaveLength(0);
      expect(events).toEqual([]);
    },
  );

  it("keeps bodies, images, hints, assertions, and verifier details out of responses and logs", async () => {
    const harness = makeHarness();
    const namespace = new RecordingNamespace(new CoreRPCStub(harness.security));
    const secret = "private-image-hint-assertion-detail";
    const events: unknown[] = [];
    const logger: PrivacySafeLogger = { error: (event) => events.push(event) };
    const model: VisionModel = {
      async analyze(): Promise<MealAnalysisV1> {
        throw new Error(secret);
      },
    };
    const worker = createTestWorker(model, namespace, logger);
    await establishRouteAttestation(worker);
    const issued = (await (
      await postJSON(worker, "/v1/attest/challenge", { keyId })
    ).json()) as Challenge;
    const body = analyzeRequest({ challenge: issued.challenge, hints: secret });
    const response = await postJSON(worker, "/v1/analyze", body, {
      "x-app-attest-key-id": keyId,
      "x-app-attest-assertion": Buffer.from(assertionFor(body, 1)).toString("base64"),
    });
    const serialized = JSON.stringify(await response.json());
    const logged = JSON.stringify(events);

    expect(response.status).toBe(500);
    expect(serialized).not.toContain(secret);
    expect(serialized).not.toContain("imageBase64");
    expect(logged).not.toContain(secret);
    expect(logged).not.toContain("imageBase64");
    expect(logged).not.toContain("assertion");
  });
});
