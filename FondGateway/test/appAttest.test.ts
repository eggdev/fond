import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { Effect } from "effect";
import { describe, expect, it } from "vitest";

import productionAttestation from "../node_modules/node-app-attest/test/fixtures/attestation-production.json" with { type: "json" };
import {
  AppAttestVerifier,
  NodeAppAttestVerifierLive,
  canonicalAnalyzePayload,
  canonicalBarcodePayload,
  decodeStrictBase64,
  isValidAppAttestKeyId,
  makeAppAttestVerifierTestLayer,
  sha256Hex,
  type CanonicalAnalyzeInput,
} from "../src/appAttest.js";

const keyId = Buffer.alloc(32, 0x41).toString("base64");
const imageSHA256 = "0123456789abcdef".repeat(4);

const canonicalInput: CanonicalAnalyzeInput = {
  requestId: "123e4567-e89b-42d3-a456-426614174000",
  mode: "meal",
  mimeType: "image/jpeg",
  imageSHA256,
  hints: "sauce on side",
  challenge: "challenge-123",
};

describe("App Attest canonical payload", () => {
  it("matches the cross-platform sorted JSON byte fixture", () => {
    const expected =
      '{"challenge":"challenge-123","hints":"sauce on side","imageSHA256":"0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef","mimeType":"image/jpeg","mode":"meal","requestId":"123e4567-e89b-42d3-a456-426614174000"}';

    expect(Buffer.from(canonicalAnalyzePayload(canonicalInput)).toString("utf8")).toBe(
      expected,
    );
    expect(createHash("sha256").update(expected).digest("hex")).toBe(
      "056cd080fec09bdc9a66b45057db5790669b598e7cb4c38a0e55415a26417a45",
    );
  });

  it("preserves null and Unicode hints without locale-dependent ordering", () => {
    expect(
      Buffer.from(
        canonicalAnalyzePayload({ ...canonicalInput, hints: null, challenge: "雪/☃" }),
      ).toString("utf8"),
    ).toBe(
      '{"challenge":"雪/☃","hints":null,"imageSHA256":"0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef","mimeType":"image/jpeg","mode":"meal","requestId":"123e4567-e89b-42d3-a456-426614174000"}',
    );
  });

  it("binds text-only null image fields into the signed payload", () => {
    expect(
      Buffer.from(
        canonicalAnalyzePayload({
          ...canonicalInput,
          mimeType: null,
          imageSHA256: null,
          hints: "Lunch: lentil soup and toast",
        }),
      ).toString("utf8"),
    ).toBe(
      '{"challenge":"challenge-123","hints":"Lunch: lentil soup and toast","imageSHA256":null,"mimeType":null,"mode":"meal","requestId":"123e4567-e89b-42d3-a456-426614174000"}',
    );
  });

  it("binds barcode, challenge, and request ID into sorted signed bytes", () => {
    expect(
      Buffer.from(canonicalBarcodePayload({
        requestId: canonicalInput.requestId,
        barcode: "3017620422003",
        challenge: canonicalInput.challenge,
      })).toString("utf8"),
    ).toBe(
      '{"barcode":"3017620422003","challenge":"challenge-123","requestId":"123e4567-e89b-42d3-a456-426614174000"}',
    );
  });

  it("hashes exact bytes as lowercase SHA-256", () => {
    expect(sha256Hex(Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]))).toBe(
      "32461d5bd1773012acef0ba15636752949bd7c2ce50f9172159d9f56cf0dd9af",
    );
  });
});

describe("strict base64 and App Attest key identifiers", () => {
  it("accepts only canonical standard-base64 values within the byte bound", () => {
    const value = Buffer.from("private bytes").toString("base64");
    expect(decodeStrictBase64(value, 13)).toEqual(Buffer.from("private bytes"));
    expect(decodeStrictBase64(value, 12)).toBeNull();
    expect(decodeStrictBase64(value.replace(/=$/, ""))).toBeNull();
    expect(decodeStrictBase64(`${value}\n`)).toBeNull();
    expect(decodeStrictBase64("AB==")).toBeNull();
  });

  it("accepts only canonical standard-base64 SHA-256 key identifiers", () => {
    expect(isValidAppAttestKeyId(keyId)).toBe(true);
    expect(isValidAppAttestKeyId(keyId.replace(/=$/, ""))).toBe(false);
    expect(isValidAppAttestKeyId(keyId.replace("Q", "-"))).toBe(false);
    expect(isValidAppAttestKeyId(Buffer.alloc(31).toString("base64"))).toBe(false);
    expect(isValidAppAttestKeyId(`${keyId}\n`)).toBe(false);
  });
});

describe("AppAttestVerifier layers", () => {
  const bundleIdentifier = "io.uebelacker.AppAttestExample";
  const teamIdentifier = "V8H6LQ9448";

  it("validates Apple's production chain, App ID, nonce, and key identifier", async () => {
    const challenge = Buffer.from(productionAttestation.challenge, "base64").toString("utf8");
    const result = await Effect.runPromise(
      Effect.gen(function* () {
        const verifier = yield* AppAttestVerifier;
        return yield* verifier.verifyAttestation({
          keyId: productionAttestation.keyId,
          challenge,
          attestation: Buffer.from(productionAttestation.attestation, "base64"),
        });
      }).pipe(
        Effect.provide(
          NodeAppAttestVerifierLive({
            bundleIdentifier,
            teamIdentifier,
            environment: "production",
          }),
        ),
      ),
    );

    expect(result.publicKey).toContain("BEGIN PUBLIC KEY");
    expect(result.receipt).not.toHaveLength(0);
  });

  it("maps library defects to one privacy-safe tagged failure", async () => {
    const privateChallenge = Buffer.from(productionAttestation.challenge, "base64").toString(
      "utf8",
    );
    const failure = await Effect.runPromise(
      Effect.gen(function* () {
        const verifier = yield* AppAttestVerifier;
        return yield* Effect.flip(
          verifier.verifyAttestation({
            keyId: productionAttestation.keyId,
            challenge: privateChallenge,
            attestation: Buffer.from(productionAttestation.attestation, "base64"),
          }),
        );
      }).pipe(
        Effect.provide(
          NodeAppAttestVerifierLive({
            bundleIdentifier: "com.blockmengroup.fond",
            teamIdentifier,
            environment: "production",
          }),
        ),
      ),
    );

    expect(failure).toMatchObject({
      _tag: "AuthorizationRejected",
      code: "attestation_invalid",
      status: 401,
    });
    const serialized = JSON.stringify(failure);
    expect(serialized).not.toContain(privateChallenge);
    expect(serialized).not.toContain("appId does not match");
    expect(serialized).not.toContain(productionAttestation.attestation.slice(0, 32));
  });

  it("provides deterministic fixture behavior through a Layer", async () => {
    const inputs: string[] = [];
    const layer = makeAppAttestVerifierTestLayer({
      verifyAttestation: (input) => {
        inputs.push(input.keyId);
        return Effect.succeed({
          keyId: input.keyId,
          publicKey: "test-public-key",
          receipt: null,
        });
      },
      verifyAssertion: (input) => {
        inputs.push(input.publicKey);
        return Effect.succeed({ signCount: input.signCount + 1 });
      },
    });

    const results = await Effect.runPromise(
      Effect.gen(function* () {
        const verifier = yield* AppAttestVerifier;
        const attestation = yield* verifier.verifyAttestation({
          keyId,
          challenge: "fixture",
          attestation: Uint8Array.of(1),
        });
        const assertion = yield* verifier.verifyAssertion({
          assertion: Uint8Array.of(2),
          payload: Uint8Array.of(3),
          publicKey: attestation.publicKey,
          signCount: 0,
        });
        return { attestation, assertion };
      }).pipe(Effect.provide(layer)),
    );

    expect(results).toEqual({
      attestation: { keyId, publicKey: "test-public-key", receipt: null },
      assertion: { signCount: 1 },
    });
    expect(inputs).toEqual([keyId, "test-public-key"]);
  });
});
