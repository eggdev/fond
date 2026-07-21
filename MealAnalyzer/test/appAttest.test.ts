import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

import productionAttestation from "../node_modules/node-app-attest/test/fixtures/attestation-production.json";
import {
  canonicalAnalyzePayload,
  isValidAppAttestKeyId,
  NodeAppAttestVerifier,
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

  it("hashes exact bytes as lowercase SHA-256", () => {
    expect(sha256Hex(Uint8Array.from([0xff, 0xd8, 0xff, 0xd9]))).toBe(
      "32461d5bd1773012acef0ba15636752949bd7c2ce50f9172159d9f56cf0dd9af",
    );
  });
});

describe("App Attest key identifiers", () => {
  it("accepts only canonical standard-base64 SHA-256 key identifiers", () => {
    expect(isValidAppAttestKeyId(keyId)).toBe(true);
    expect(isValidAppAttestKeyId(keyId.replace(/=$/, ""))).toBe(false);
    expect(isValidAppAttestKeyId(keyId.replace("Q", "-"))).toBe(false);
    expect(isValidAppAttestKeyId(Buffer.alloc(31).toString("base64"))).toBe(false);
    expect(isValidAppAttestKeyId(`${keyId}\n`)).toBe(false);
  });
});

describe("pinned node-app-attest integration", () => {
  const bundleIdentifier = "io.uebelacker.AppAttestExample";
  const teamIdentifier = "V8H6LQ9448";

  it("validates Apple's production chain, App ID, nonce, and key identifier", () => {
    const verifier = new NodeAppAttestVerifier({
      bundleIdentifier,
      teamIdentifier,
      environment: "production",
    });
    const challenge = Buffer.from(productionAttestation.challenge, "base64").toString("utf8");

    const result = verifier.verifyAttestation({
      keyId: productionAttestation.keyId,
      challenge,
      attestation: Buffer.from(productionAttestation.attestation, "base64"),
    });

    expect(result.publicKey).toContain("BEGIN PUBLIC KEY");
    expect(result.receipt).not.toHaveLength(0);
  });

  it("rejects the same valid chain when the configured App ID is wrong", () => {
    const verifier = new NodeAppAttestVerifier({
      bundleIdentifier: "com.blockmengroup.fond",
      teamIdentifier,
      environment: "production",
    });

    expect(() =>
      verifier.verifyAttestation({
        keyId: productionAttestation.keyId,
        challenge: Buffer.from(productionAttestation.challenge, "base64").toString("utf8"),
        attestation: Buffer.from(productionAttestation.attestation, "base64"),
      }),
    ).toThrow("appId does not match");
  });
});
