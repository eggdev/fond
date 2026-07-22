import { Buffer } from "node:buffer";
import { randomBytes as nodeRandomBytes } from "node:crypto";
import { Context, Effect, Layer } from "effect";

import {
  AppAttestVerifier,
  canonicalAnalyzePayload,
  decodeStrictBase64,
  isValidAppAttestKeyId,
  sha256Hex,
} from "./appAttest.js";
import type { AnalyzeRequestV1 } from "./contracts.js";
import { AuthorizationRejected, SecurityStateError } from "./errors.js";

export const CHALLENGE_TTL_MILLISECONDS = 5 * 60 * 1_000;
export const REQUEST_ID_TTL_MILLISECONDS = 5 * 60 * 1_000;
export const CHALLENGE_ENTROPY_BYTES = 32;

export interface ChallengeRecord {
  readonly challengeHash: string;
  readonly expiresAt: number;
  readonly consumedAt: number | null;
}

export interface InstallationRecord {
  readonly keyId: string;
  readonly publicKey: string;
  readonly receipt: string | null;
  readonly signCount: number;
  readonly createdAt: number;
  readonly lastUsedAt: number;
}

export interface SecurityTransaction {
  readonly insertChallenge: (record: ChallengeRecord) => boolean;
  readonly consumeChallenge: (challengeHash: string, now: number) => boolean;
  readonly getInstallation: (keyId: string) => InstallationRecord | null;
  readonly insertInstallation: (record: InstallationRecord) => boolean;
  readonly reserveRequest: (requestId: string, expiresAt: number, now: number) => boolean;
  readonly advanceSignCount: (
    keyId: string,
    expectedSignCount: number,
    nextSignCount: number,
    lastUsedAt: number,
  ) => boolean;
}

export interface SecurityDatabaseService {
  readonly transaction: <A>(
    operation: (transaction: SecurityTransaction) => A,
  ) => Effect.Effect<A, SecurityStateError>;
}

export class SecurityDatabase extends Context.Tag("fond/SecurityDatabase")<
  SecurityDatabase,
  SecurityDatabaseService
>() {}

export interface Challenge {
  readonly challenge: string;
  readonly expiresAt: number;
}

export interface AttestRequest {
  readonly keyId: string;
  readonly challenge: string;
  readonly attestation: Uint8Array;
}

export interface AnalyzeAuthorizationRequest {
  readonly keyId: string;
  readonly assertion: Uint8Array;
  readonly request: AnalyzeRequestV1;
}

export interface InstallationSecurityOptions {
  readonly now?: () => number;
  readonly randomBytes?: (length: number) => Uint8Array;
}

export interface InstallationSecurityCoreService {
  readonly issueChallenge: (
    keyId: string,
  ) => Effect.Effect<Challenge, AuthorizationRejected | SecurityStateError>;
  readonly attest: (
    input: AttestRequest,
  ) => Effect.Effect<void, AuthorizationRejected | SecurityStateError>;
  readonly authorizeAnalyze: (
    input: AnalyzeAuthorizationRequest,
  ) => Effect.Effect<void, AuthorizationRejected | SecurityStateError>;
}

export class InstallationSecurityCore extends Context.Tag("fond/InstallationSecurityCore")<
  InstallationSecurityCore,
  InstallationSecurityCoreService
>() {}

export function InstallationSecurityCoreLayer(
  options: InstallationSecurityOptions = {},
): Layer.Layer<
  InstallationSecurityCore,
  never,
  AppAttestVerifier | SecurityDatabase
> {
  return Layer.effect(
    InstallationSecurityCore,
    Effect.gen(function* () {
      const database = yield* SecurityDatabase;
      const verifier = yield* AppAttestVerifier;
      const now = options.now ?? Date.now;
      const randomBytes =
        options.randomBytes ??
        ((length: number): Uint8Array => nodeRandomBytes(length));

      const currentTime = Effect.try({
        try: now,
        catch: () => new SecurityStateError("SECURITY_STORAGE_UNAVAILABLE"),
      });
      const entropy = Effect.try({
        try: () => randomBytes(CHALLENGE_ENTROPY_BYTES),
        catch: () => new SecurityStateError("SECURITY_STORAGE_UNAVAILABLE"),
      });

      const issueChallenge: InstallationSecurityCoreService["issueChallenge"] = (keyId) => {
        if (!isValidAppAttestKeyId(keyId)) {
          return Effect.fail(new AuthorizationRejected("key_invalid"));
        }

        return Effect.all({ currentTime, entropy }).pipe(
          Effect.flatMap(({ currentTime: issuedAt, entropy: challengeEntropy }) => {
            const challenge = Buffer.from(challengeEntropy).toString("base64url");
            const expiresAt = issuedAt + CHALLENGE_TTL_MILLISECONDS;
            return Effect.uninterruptible(
              database.transaction((transaction) =>
                transaction.insertChallenge({
                  challengeHash: sha256Hex(Buffer.from(challenge, "utf8")),
                  expiresAt,
                  consumedAt: null,
                }),
              ),
            ).pipe(
              Effect.flatMap((inserted) =>
                inserted
                  ? Effect.succeed({ challenge, expiresAt })
                  : Effect.fail(new SecurityStateError("SECURITY_TRANSACTION_FAILED")),
              ),
            );
          }),
        );
      };

      const attest: InstallationSecurityCoreService["attest"] = (input) => {
        if (!isValidAppAttestKeyId(input.keyId)) {
          return Effect.fail(new AuthorizationRejected("key_invalid"));
        }

        return currentTime.pipe(
          Effect.flatMap((attestedAt) =>
            Effect.uninterruptible(
              database.transaction((transaction) =>
                transaction.consumeChallenge(
                  sha256Hex(Buffer.from(input.challenge, "utf8")),
                  attestedAt,
                ),
              ),
            ).pipe(
              Effect.flatMap((consumed) =>
                consumed
                  ? verifier.verifyAttestation(input)
                  : Effect.fail(new AuthorizationRejected("challenge_invalid")),
              ),
              Effect.flatMap((verified) => {
                if (verified.keyId !== input.keyId) {
                  return Effect.fail(new AuthorizationRejected("attestation_invalid"));
                }
                return Effect.uninterruptible(
                  database.transaction((transaction) =>
                    transaction.insertInstallation({
                      keyId: input.keyId,
                      publicKey: verified.publicKey,
                      receipt: verified.receipt,
                      signCount: 0,
                      createdAt: attestedAt,
                      lastUsedAt: attestedAt,
                    }),
                  ),
                ).pipe(
                  Effect.flatMap((inserted) =>
                    inserted
                      ? Effect.void
                      : Effect.fail(new AuthorizationRejected("key_invalid")),
                  ),
                );
              }),
            ),
          ),
        );
      };

      const authorizeAnalyze: InstallationSecurityCoreService["authorizeAnalyze"] = (input) => {
        if (!isValidAppAttestKeyId(input.keyId)) {
          return Effect.fail(new AuthorizationRejected("key_invalid"));
        }

        return currentTime.pipe(
          Effect.flatMap((authorizedAt) =>
            Effect.uninterruptible(
              database.transaction((transaction) =>
                transaction.getInstallation(input.keyId),
              ),
            ).pipe(
              Effect.flatMap((installation) => {
                if (installation === null) {
                  return Effect.fail(new AuthorizationRejected("key_invalid"));
                }
                return Effect.uninterruptible(
                  database.transaction((transaction) =>
                    transaction.consumeChallenge(
                      sha256Hex(Buffer.from(input.request.challenge, "utf8")),
                      authorizedAt,
                    ),
                  ),
                ).pipe(
                  Effect.flatMap((consumed) =>
                    consumed
                      ? Effect.succeed(installation)
                      : Effect.fail(new AuthorizationRejected("challenge_invalid")),
                  ),
                );
              }),
              Effect.flatMap((installation) => {
                const image = decodeStrictBase64(input.request.imageBase64);
                if (
                  image === null ||
                  sha256Hex(image) !== input.request.imageSHA256
                ) {
                  return Effect.fail(new AuthorizationRejected("image_hash_mismatch"));
                }
                return Effect.uninterruptible(
                  database.transaction((transaction) =>
                    transaction.reserveRequest(
                      input.request.requestId,
                      authorizedAt + REQUEST_ID_TTL_MILLISECONDS,
                      authorizedAt,
                    ),
                  ),
                ).pipe(
                  Effect.flatMap((reserved) =>
                    reserved
                      ? Effect.succeed(installation)
                      : Effect.fail(new AuthorizationRejected("replay_detected")),
                  ),
                );
              }),
              Effect.flatMap((installation) =>
                verifier
                  .verifyAssertion({
                    assertion: input.assertion,
                    payload: canonicalAnalyzePayload({
                      requestId: input.request.requestId,
                      mode: input.request.mode,
                      mimeType: input.request.mimeType,
                      imageSHA256: input.request.imageSHA256,
                      hints: input.request.hints,
                      challenge: input.request.challenge,
                    }),
                    publicKey: installation.publicKey,
                    signCount: installation.signCount,
                  })
                  .pipe(
                    Effect.map((verified) => ({ installation, verified })),
                  ),
              ),
              Effect.flatMap(({ installation, verified }) => {
                if (verified.signCount <= installation.signCount) {
                  return Effect.fail(new AuthorizationRejected("assertion_invalid"));
                }
                return Effect.uninterruptible(
                  database.transaction((transaction) =>
                    transaction.advanceSignCount(
                      input.keyId,
                      installation.signCount,
                      verified.signCount,
                      authorizedAt,
                    ),
                  ),
                ).pipe(
                  Effect.flatMap((advanced) =>
                    advanced
                      ? Effect.void
                      : Effect.fail(new AuthorizationRejected("assertion_invalid")),
                  ),
                );
              }),
            ),
          ),
        );
      };

      return InstallationSecurityCore.of({
        issueChallenge,
        attest,
        authorizeAnalyze,
      });
    }),
  );
}
