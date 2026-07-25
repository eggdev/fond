import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import {
  verifyAssertion as nodeVerifyAssertion,
  verifyAttestation as nodeVerifyAttestation,
} from "node-app-attest";
import { Context, Effect, Layer } from "effect";

import type { CaptureMode } from "./contracts.js";
import { AuthorizationRejected, StartupError } from "./errors.js";

export interface CanonicalAnalyzeInput {
  readonly requestId: string;
  readonly mode: CaptureMode;
  readonly mimeType: "image/jpeg" | null;
  readonly imageSHA256: string | null;
  readonly hints: string | null;
  readonly challenge: string;
}

export interface CanonicalBarcodeInput {
  readonly requestId: string;
  readonly barcode: string;
  readonly challenge: string;
}

export interface CanonicalFoodSearchInput {
  readonly requestId: string;
  readonly query: string;
  readonly challenge: string;
}

export interface AttestationInput {
  readonly keyId: string;
  readonly challenge: string;
  readonly attestation: Uint8Array;
}

export interface AssertionInput {
  readonly assertion: Uint8Array;
  readonly payload: Uint8Array;
  readonly publicKey: string;
  readonly signCount: number;
}

export interface VerifiedAttestation {
  readonly keyId: string;
  readonly publicKey: string;
  readonly receipt: string | null;
}

export interface VerifiedAssertion {
  readonly signCount: number;
}

export interface AppAttestVerifierService {
  readonly verifyAttestation: (
    input: AttestationInput,
  ) => Effect.Effect<VerifiedAttestation, AuthorizationRejected>;
  readonly verifyAssertion: (
    input: AssertionInput,
  ) => Effect.Effect<VerifiedAssertion, AuthorizationRejected>;
}

export class AppAttestVerifier extends Context.Tag("fond/AppAttestVerifier")<
  AppAttestVerifier,
  AppAttestVerifierService
>() {}

export interface NodeAppAttestConfiguration {
  readonly bundleIdentifier: string;
  readonly teamIdentifier: string;
  readonly environment: "development" | "production";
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

export function canonicalBarcodePayload(input: CanonicalBarcodeInput): Uint8Array {
  const canonicalJSON = JSON.stringify({
    barcode: input.barcode,
    challenge: input.challenge,
    requestId: input.requestId,
  });
  return new TextEncoder().encode(canonicalJSON);
}

// The client signs the lowercased request identifier, so normalize it here
// rather than trusting the casing that arrived on the wire.
export function canonicalFoodSearchPayload(input: CanonicalFoodSearchInput): Uint8Array {
  const canonicalJSON = JSON.stringify({
    challenge: input.challenge,
    query: input.query,
    requestId: input.requestId.toLowerCase(),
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
  if (
    value.length === 0 ||
    value.length % 4 !== 0 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(value)
  ) {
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function decodeAttestationResult(
  value: unknown,
  input: AttestationInput,
  environment: NodeAppAttestConfiguration["environment"],
): Effect.Effect<VerifiedAttestation, AuthorizationRejected> {
  if (
    !isRecord(value) ||
    value.keyId !== input.keyId ||
    typeof value.publicKey !== "string" ||
    value.publicKey.length === 0 ||
    (environment === "production" && value.environment !== "production")
  ) {
    return Effect.fail(new AuthorizationRejected("attestation_invalid"));
  }

  if (value.receipt === null || value.receipt === undefined) {
    return Effect.succeed({
      keyId: input.keyId,
      publicKey: value.publicKey,
      receipt: null,
    });
  }
  if (!(value.receipt instanceof Uint8Array)) {
    return Effect.fail(new AuthorizationRejected("attestation_invalid"));
  }
  return Effect.succeed({
    keyId: input.keyId,
    publicKey: value.publicKey,
    receipt: Buffer.from(value.receipt).toString("base64"),
  });
}

function decodeAssertionResult(
  value: unknown,
  previousSignCount: number,
): Effect.Effect<VerifiedAssertion, AuthorizationRejected> {
  if (
    !isRecord(value) ||
    typeof value.signCount !== "number" ||
    !Number.isSafeInteger(value.signCount) ||
    value.signCount <= previousSignCount
  ) {
    return Effect.fail(new AuthorizationRejected("assertion_invalid"));
  }
  return Effect.succeed({ signCount: value.signCount });
}

export function NodeAppAttestVerifierLive(configuration: NodeAppAttestConfiguration) {
  if (
    configuration.bundleIdentifier.length === 0 ||
    configuration.teamIdentifier.length === 0
  ) {
    return Layer.fail(new StartupError("INVALID_CONFIGURATION"));
  }

  return Layer.succeed(
    AppAttestVerifier,
    AppAttestVerifier.of({
      verifyAttestation: (input) =>
        Effect.try({
          try: (): unknown =>
            nodeVerifyAttestation({
              attestation: Buffer.from(input.attestation),
              challenge: Buffer.from(input.challenge, "utf8"),
              keyId: input.keyId,
              bundleIdentifier: configuration.bundleIdentifier,
              teamIdentifier: configuration.teamIdentifier,
              allowDevelopmentEnvironment: configuration.environment === "development",
            }),
          catch: () => new AuthorizationRejected("attestation_invalid"),
        }).pipe(
          Effect.flatMap((result) =>
            decodeAttestationResult(result, input, configuration.environment),
          ),
        ),
      verifyAssertion: (input) =>
        Effect.try({
          try: (): unknown =>
            nodeVerifyAssertion({
              assertion: Buffer.from(input.assertion),
              payload: Buffer.from(input.payload),
              publicKey: input.publicKey,
              bundleIdentifier: configuration.bundleIdentifier,
              teamIdentifier: configuration.teamIdentifier,
              signCount: input.signCount,
            }),
          catch: () => new AuthorizationRejected("assertion_invalid"),
        }).pipe(
          Effect.flatMap((result) => decodeAssertionResult(result, input.signCount)),
        ),
    }),
  );
}

export function makeAppAttestVerifierTestLayer(service: AppAttestVerifierService) {
  return Layer.succeed(AppAttestVerifier, AppAttestVerifier.of(service));
}
