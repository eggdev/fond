import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { verifyAssertion, verifyAttestation } from "node-app-attest";

import type { CaptureMode } from "./contracts.js";

export interface CanonicalAnalyzeInput {
  requestId: string;
  mode: CaptureMode;
  mimeType: "image/jpeg";
  imageSHA256: string;
  hints: string | null;
  challenge: string;
}

export interface AttestationInput {
  keyId: string;
  challenge: string;
  attestation: Uint8Array;
}

export interface AssertionInput {
  assertion: Uint8Array;
  payload: Uint8Array;
  publicKey: string;
  signCount: number;
}

export interface AppAttestVerifier {
  verifyAttestation(input: AttestationInput): {
    keyId: string;
    publicKey: string;
    receipt: string | null;
  };
  verifyAssertion(input: AssertionInput): { signCount: number };
}

export interface NodeAppAttestConfiguration {
  bundleIdentifier: string;
  teamIdentifier: string;
  environment: "development" | "production";
}

export function canonicalAnalyzePayload(input: CanonicalAnalyzeInput): Uint8Array {
  const canonicalJSON = JSON.stringify({
    challenge: input.challenge,
    hints: input.hints,
    imageSHA256: input.imageSHA256,
    mimeType: input.mimeType,
    mode: input.mode,
    requestId: input.requestId,
  });
  return new TextEncoder().encode(canonicalJSON);
}

export function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export function decodeStrictBase64(
  value: string,
  maximumBytes = Number.MAX_SAFE_INTEGER,
): Uint8Array | null {
  if (value.length === 0 || value.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    return null;
  }
  const decoded = Buffer.from(value, "base64");
  return decoded.byteLength <= maximumBytes && decoded.toString("base64") === value
    ? decoded
    : null;
}

export function isValidAppAttestKeyId(value: string): boolean {
  if (!/^[A-Za-z0-9+/]{43}=$/.test(value)) {
    return false;
  }
  const decoded = decodeStrictBase64(value, 32);
  return decoded?.byteLength === 32;
}

function requireRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`Invalid ${label} result`);
  }
  return value as Record<string, unknown>;
}

export class NodeAppAttestVerifier implements AppAttestVerifier {
  constructor(private readonly configuration: NodeAppAttestConfiguration) {
    if (
      configuration.bundleIdentifier.length === 0 ||
      configuration.teamIdentifier.length === 0
    ) {
      throw new Error("App Attest identifiers are required");
    }
  }

  verifyAttestation(input: AttestationInput): {
    keyId: string;
    publicKey: string;
    receipt: string | null;
  } {
    const untrustedResult: unknown = verifyAttestation({
      attestation: Buffer.from(input.attestation),
      challenge: Buffer.from(input.challenge, "utf8"),
      keyId: input.keyId,
      bundleIdentifier: this.configuration.bundleIdentifier,
      teamIdentifier: this.configuration.teamIdentifier,
      allowDevelopmentEnvironment: this.configuration.environment === "development",
    });
    const result = requireRecord(untrustedResult, "attestation");
    if (
      result.keyId !== input.keyId ||
      typeof result.publicKey !== "string" ||
      result.publicKey.length === 0
    ) {
      throw new Error("Invalid attestation result");
    }
    if (
      this.configuration.environment === "production" &&
      result.environment !== "production"
    ) {
      throw new Error("Development attestation is not allowed");
    }

    let receipt: string | null = null;
    if (result.receipt !== null && result.receipt !== undefined) {
      if (!(result.receipt instanceof Uint8Array)) {
        throw new Error("Invalid attestation receipt");
      }
      receipt = Buffer.from(result.receipt).toString("base64");
    }
    return { keyId: input.keyId, publicKey: result.publicKey, receipt };
  }

  verifyAssertion(input: AssertionInput): { signCount: number } {
    const untrustedResult: unknown = verifyAssertion({
      assertion: Buffer.from(input.assertion),
      payload: Buffer.from(input.payload),
      publicKey: input.publicKey,
      bundleIdentifier: this.configuration.bundleIdentifier,
      teamIdentifier: this.configuration.teamIdentifier,
      signCount: input.signCount,
    });
    const result = requireRecord(untrustedResult, "assertion");
    if (
      typeof result.signCount !== "number" ||
      !Number.isSafeInteger(result.signCount) ||
      result.signCount <= input.signCount
    ) {
      throw new Error("Invalid assertion counter");
    }
    return { signCount: result.signCount };
  }
}
