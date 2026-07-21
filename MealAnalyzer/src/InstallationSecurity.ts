import { Buffer } from "node:buffer";
import { DurableObject } from "cloudflare:workers";

import {
  NodeAppAttestVerifier,
  canonicalAnalyzePayload,
  isValidAppAttestKeyId,
  sha256Hex,
  type AppAttestVerifier,
} from "./appAttest.js";
import type { AnalyzeRequestV1 } from "./contracts.js";

const CHALLENGE_TTL_MILLISECONDS = 5 * 60 * 1_000;
const REQUEST_ID_TTL_MILLISECONDS = 5 * 60 * 1_000;
const CHALLENGE_ENTROPY_BYTES = 32;

export type SecurityErrorCode =
  | "key_invalid"
  | "challenge_invalid"
  | "attestation_invalid"
  | "assertion_invalid"
  | "image_hash_mismatch"
  | "replay_detected"
  | "internal_error";

export class SecurityError extends Error {
  constructor(
    readonly code: SecurityErrorCode,
    readonly status: number,
  ) {
    super("App Attest verification failed");
    this.name = "SecurityError";
  }
}

export interface ChallengeRecord {
  challengeHash: string;
  expiresAt: number;
  consumedAt: number | null;
}

export interface InstallationRecord {
  keyId: string;
  publicKey: string;
  receipt: string | null;
  signCount: number;
  createdAt: number;
  lastUsedAt: number;
}

export interface SecurityDatabase {
  insertChallenge(record: ChallengeRecord): void;
  consumeChallenge(challengeHash: string, now: number): boolean;
  getInstallation(keyId: string): InstallationRecord | null;
  insertInstallation(record: InstallationRecord): boolean;
  reserveRequest(requestId: string, expiresAt: number, now: number): boolean;
  advanceSignCount(
    keyId: string,
    expectedSignCount: number,
    nextSignCount: number,
    lastUsedAt: number,
  ): boolean;
}

export interface Challenge {
  challenge: string;
  expiresAt: number;
}

export interface AttestRequest {
  keyId: string;
  challenge: string;
  attestation: Uint8Array;
}

export interface AnalyzeAuthorizationRequest {
  keyId: string;
  assertion: Uint8Array;
  request: AnalyzeRequestV1;
}

interface InstallationSecurityOptions {
  now?: () => number;
  randomBytes?: (length: number) => Uint8Array;
}

function decodeStrictBase64(value: string): Uint8Array | null {
  if (value.length === 0 || value.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    return null;
  }
  const decoded = Buffer.from(value, "base64");
  return decoded.toString("base64") === value ? decoded : null;
}

export class InstallationSecurityCore {
  readonly #now: () => number;
  readonly #randomBytes: (length: number) => Uint8Array;

  constructor(
    private readonly database: SecurityDatabase,
    private readonly verifier: AppAttestVerifier,
    options: InstallationSecurityOptions = {},
  ) {
    this.#now = options.now ?? Date.now;
    this.#randomBytes =
      options.randomBytes ??
      ((length) => {
        const entropy = new Uint8Array(length);
        crypto.getRandomValues(entropy);
        return entropy;
      });
  }

  issueChallenge(keyId: string): Challenge {
    if (!isValidAppAttestKeyId(keyId)) {
      throw new SecurityError("key_invalid", 401);
    }

    const challenge = Buffer.from(this.#randomBytes(CHALLENGE_ENTROPY_BYTES)).toString(
      "base64url",
    );
    const now = this.#now();
    const expiresAt = now + CHALLENGE_TTL_MILLISECONDS;
    this.database.insertChallenge({
      challengeHash: sha256Hex(Buffer.from(challenge, "utf8")),
      expiresAt,
      consumedAt: null,
    });
    return { challenge, expiresAt };
  }

  attest(input: AttestRequest): void {
    if (!isValidAppAttestKeyId(input.keyId)) {
      throw new SecurityError("key_invalid", 401);
    }
    const now = this.#now();
    const challengeHash = sha256Hex(Buffer.from(input.challenge, "utf8"));
    if (!this.database.consumeChallenge(challengeHash, now)) {
      throw new SecurityError("challenge_invalid", 401);
    }

    let verified: ReturnType<AppAttestVerifier["verifyAttestation"]>;
    try {
      verified = this.verifier.verifyAttestation(input);
    } catch (error) {
      if (error instanceof SecurityError) {
        throw error;
      }
      throw new SecurityError("attestation_invalid", 401);
    }
    if (verified.keyId !== input.keyId) {
      throw new SecurityError("attestation_invalid", 401);
    }

    const inserted = this.database.insertInstallation({
      keyId: input.keyId,
      publicKey: verified.publicKey,
      receipt: verified.receipt,
      signCount: 0,
      createdAt: now,
      lastUsedAt: now,
    });
    if (!inserted) {
      throw new SecurityError("key_invalid", 401);
    }
  }

  authorizeAnalyze(input: AnalyzeAuthorizationRequest): void {
    if (!isValidAppAttestKeyId(input.keyId)) {
      throw new SecurityError("key_invalid", 401);
    }
    const installation = this.database.getInstallation(input.keyId);
    if (installation === null) {
      throw new SecurityError("key_invalid", 401);
    }

    const now = this.#now();
    const challengeHash = sha256Hex(Buffer.from(input.request.challenge, "utf8"));
    if (!this.database.consumeChallenge(challengeHash, now)) {
      throw new SecurityError("challenge_invalid", 401);
    }

    const image = decodeStrictBase64(input.request.imageBase64);
    if (
      image === null ||
      sha256Hex(image) !== input.request.imageSHA256
    ) {
      throw new SecurityError("image_hash_mismatch", 401);
    }

    if (
      !this.database.reserveRequest(
        input.request.requestId,
        now + REQUEST_ID_TTL_MILLISECONDS,
        now,
      )
    ) {
      throw new SecurityError("replay_detected", 409);
    }

    const payload = canonicalAnalyzePayload({
      requestId: input.request.requestId,
      mode: input.request.mode,
      mimeType: input.request.mimeType,
      imageSHA256: input.request.imageSHA256,
      hints: input.request.hints,
      challenge: input.request.challenge,
    });

    let nextSignCount: number;
    try {
      nextSignCount = this.verifier.verifyAssertion({
        assertion: input.assertion,
        payload,
        publicKey: installation.publicKey,
        signCount: installation.signCount,
      }).signCount;
    } catch (error) {
      if (error instanceof SecurityError) {
        throw error;
      }
      throw new SecurityError("assertion_invalid", 401);
    }

    if (
      nextSignCount <= installation.signCount ||
      !this.database.advanceSignCount(
        input.keyId,
        installation.signCount,
        nextSignCount,
        now,
      )
    ) {
      throw new SecurityError("assertion_invalid", 401);
    }
  }
}

interface InstallationRow extends Record<string, SqlStorageValue> {
  keyId: string;
  publicKey: string;
  receipt: string | null;
  signCount: number;
  createdAt: number;
  lastUsedAt: number;
}

class SQLiteSecurityDatabase implements SecurityDatabase {
  constructor(private readonly sql: SqlStorage) {
    sql.exec(`
      CREATE TABLE IF NOT EXISTS installation (
        keyId TEXT PRIMARY KEY,
        publicKey TEXT NOT NULL,
        receipt TEXT,
        signCount INTEGER NOT NULL CHECK (signCount >= 0),
        createdAt INTEGER NOT NULL,
        lastUsedAt INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS challenges (
        challengeHash TEXT PRIMARY KEY,
        expiresAt INTEGER NOT NULL,
        consumedAt INTEGER
      );
      CREATE TABLE IF NOT EXISTS recentRequests (
        requestId TEXT PRIMARY KEY,
        expiresAt INTEGER NOT NULL
      );
    `);
  }

  insertChallenge(record: ChallengeRecord): void {
    this.sql.exec(
      "DELETE FROM challenges WHERE expiresAt <= ?",
      Date.now(),
    );
    this.sql.exec(
      "INSERT INTO challenges (challengeHash, expiresAt, consumedAt) VALUES (?, ?, ?)",
      record.challengeHash,
      record.expiresAt,
      record.consumedAt,
    );
  }

  consumeChallenge(challengeHash: string, now: number): boolean {
    const result = this.sql.exec(
      `UPDATE challenges
       SET consumedAt = ?
       WHERE challengeHash = ? AND consumedAt IS NULL AND expiresAt > ?`,
      now,
      challengeHash,
      now,
    );
    return result.rowsWritten === 1;
  }

  getInstallation(keyId: string): InstallationRecord | null {
    const row = this.sql.exec<InstallationRow>(
      `SELECT keyId, publicKey, receipt, signCount, createdAt, lastUsedAt
       FROM installation WHERE keyId = ?`,
      keyId,
    ).toArray()[0];
    return row === undefined
      ? null
      : {
          keyId: row.keyId,
          publicKey: row.publicKey,
          receipt: row.receipt,
          signCount: row.signCount,
          createdAt: row.createdAt,
          lastUsedAt: row.lastUsedAt,
        };
  }

  insertInstallation(record: InstallationRecord): boolean {
    const result = this.sql.exec(
      `INSERT INTO installation
         (keyId, publicKey, receipt, signCount, createdAt, lastUsedAt)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (keyId) DO NOTHING`,
      record.keyId,
      record.publicKey,
      record.receipt,
      record.signCount,
      record.createdAt,
      record.lastUsedAt,
    );
    return result.rowsWritten === 1;
  }

  reserveRequest(requestId: string, expiresAt: number, now: number): boolean {
    this.sql.exec("DELETE FROM recentRequests WHERE expiresAt <= ?", now);
    const result = this.sql.exec(
      `INSERT INTO recentRequests (requestId, expiresAt) VALUES (?, ?)
       ON CONFLICT (requestId) DO NOTHING`,
      requestId,
      expiresAt,
    );
    return result.rowsWritten === 1;
  }

  advanceSignCount(
    keyId: string,
    expectedSignCount: number,
    nextSignCount: number,
    lastUsedAt: number,
  ): boolean {
    const result = this.sql.exec(
      `UPDATE installation
       SET signCount = ?, lastUsedAt = ?
       WHERE keyId = ? AND signCount = ? AND ? > signCount`,
      nextSignCount,
      lastUsedAt,
      keyId,
      expectedSignCount,
      nextSignCount,
    );
    return result.rowsWritten === 1;
  }
}

export type SecurityRPCResult<T = undefined> =
  | { ok: true; value: T }
  | { ok: false; error: { code: SecurityErrorCode; status: number } };

function captureSecurityResult<T>(operation: () => T): SecurityRPCResult<T> {
  try {
    return { ok: true, value: operation() };
  } catch (error) {
    if (error instanceof SecurityError) {
      return { ok: false, error: { code: error.code, status: error.status } };
    }
    return { ok: false, error: { code: "internal_error", status: 500 } };
  }
}

export class InstallationSecurity extends DurableObject<Env> {
  readonly #database: SQLiteSecurityDatabase;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.#database = new SQLiteSecurityDatabase(ctx.storage.sql);
  }

  issueChallenge(keyId: string): SecurityRPCResult<Challenge> {
    return captureSecurityResult(() => this.#core().issueChallenge(keyId));
  }

  attest(input: AttestRequest): SecurityRPCResult {
    return captureSecurityResult(() => {
      this.#core().attest(input);
      return undefined;
    });
  }

  authorizeAnalyze(input: AnalyzeAuthorizationRequest): SecurityRPCResult {
    return captureSecurityResult(() => {
      this.#core().authorizeAnalyze(input);
      return undefined;
    });
  }

  #core(): InstallationSecurityCore {
    const verifier: AppAttestVerifier = {
      verifyAttestation: (input) => this.#nodeVerifier().verifyAttestation(input),
      verifyAssertion: (input) => this.#nodeVerifier().verifyAssertion(input),
    };
    return new InstallationSecurityCore(this.#database, verifier);
  }

  #nodeVerifier(): NodeAppAttestVerifier {
    const teamIdentifier = (this.env as Env & { readonly TEAM_IDENTIFIER?: string })
      .TEAM_IDENTIFIER;
    const environment = String(this.env.ENVIRONMENT);
    if (
      teamIdentifier === undefined ||
      teamIdentifier.length === 0 ||
      (environment !== "development" && environment !== "production")
    ) {
      throw new SecurityError("internal_error", 503);
    }
    return new NodeAppAttestVerifier({
      bundleIdentifier: this.env.BUNDLE_IDENTIFIER,
      teamIdentifier,
      environment,
    });
  }
}
