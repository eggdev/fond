import { isIP } from "node:net";

import {
  MAX_REQUEST_BODY_BYTES,
  parseAnalyzeRequest,
  validateMealAnalysis,
  type AnalyzeRequestV1,
} from "./contracts.js";
import {
  InstallationSecurity,
  SecurityError,
  type AnalyzeAuthorizationRequest,
  type AttestRequest,
  type Challenge,
  type SecurityErrorCode,
  type SecurityRPCResult,
} from "./InstallationSecurity.js";
import { decodeStrictBase64, isValidAppAttestKeyId } from "./appAttest.js";
import {
  MealAnalyzerError,
  type MealAnalyzerErrorCode,
} from "./errors.js";
import {
  OpenAIResponsesClient,
  OpenAIVisionModel,
  type VisionModel,
} from "./model.js";

export { InstallationSecurity } from "./InstallationSecurity.js";
export type { VisionModel } from "./model.js";

export type PrivacySafeErrorCode = MealAnalyzerErrorCode | SecurityErrorCode;

export interface PrivacySafeLogEvent {
  event: "meal_analysis_error";
  code: PrivacySafeErrorCode;
  status: number;
  requestId: string | null;
}

export interface PrivacySafeLogger {
  error(event: PrivacySafeLogEvent): void;
}

export interface InstallationSecurityRPC {
  issueChallenge(keyId: string): Promise<SecurityRPCResult<Challenge>>;
  attest(input: AttestRequest): Promise<SecurityRPCResult>;
  authorizeAnalyze(
    input: AnalyzeAuthorizationRequest,
  ): Promise<SecurityRPCResult>;
}

export interface InstallationSecurityNamespace {
  getByName(keyId: string): InstallationSecurityRPC;
}

export interface ChallengeRateLimiter {
  limit(input: { key: string }): Promise<{ success: boolean }>;
}

interface TestWorker {
  fetch(request: Request): Promise<Response>;
}

const consoleLogger: PrivacySafeLogger = {
  error(event): void {
    console.error(event);
  },
};

const allowAllChallengeRateLimiter: ChallengeRateLimiter = {
  async limit(): Promise<{ success: boolean }> {
    return { success: true };
  },
};

function jsonResponse(body: unknown, status: number): Response {
  return Response.json(body, {
    status,
    headers: {
      "cache-control": "no-store",
      "content-type": "application/json; charset=utf-8",
    },
  });
}

function privacySafeErrorResponse(
  code: PrivacySafeErrorCode,
  status: number,
  requestId: string | null,
): Response {
  return jsonResponse(
    {
      schemaVersion: 1,
      error: { code, requestId },
    },
    status,
  );
}

async function readBoundedBody(request: Request): Promise<string> {
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    const parsedLength = Number(contentLength);
    if (Number.isFinite(parsedLength) && parsedLength > MAX_REQUEST_BODY_BYTES) {
      throw new MealAnalyzerError("REQUEST_TOO_LARGE", 413);
    }
  }

  if (request.body === null) {
    return "";
  }
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  const chunks: string[] = [];
  let bytesRead = 0;

  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) {
        break;
      }
      bytesRead += chunk.value.byteLength;
      if (bytesRead > MAX_REQUEST_BODY_BYTES) {
        await reader.cancel();
        throw new MealAnalyzerError("REQUEST_TOO_LARGE", 413);
      }
      chunks.push(decoder.decode(chunk.value, { stream: true }));
    }
    chunks.push(decoder.decode());
    return chunks.join("");
  } finally {
    reader.releaseLock();
  }
}

async function parseJSONBody(request: Request): Promise<unknown> {
  const rawBody = await readBoundedBody(request);
  try {
    return JSON.parse(rawBody);
  } catch {
    throw new MealAnalyzerError("INVALID_JSON", 400);
  }
}

function isExactObject(
  value: unknown,
  keys: readonly string[],
): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const actualKeys = Object.keys(value);
  return (
    actualKeys.length === keys.length &&
    keys.every((key) => Object.prototype.hasOwnProperty.call(value, key))
  );
}


function requireKeyId(value: unknown): string {
  if (typeof value !== "string" || !isValidAppAttestKeyId(value)) {
    throw new SecurityError("key_invalid", 401);
  }
  return value;
}

function requireSuccessfulRPC<T>(result: SecurityRPCResult<T>): T {
  if (!result.ok) {
    throw new SecurityError(result.error.code, result.error.status);
  }
  return result.value;
}

function requireCloudflareConnectingIP(request: Request): string {
  const connectingIP = request.headers.get("cf-connecting-ip");
  if (connectingIP === null || isIP(connectingIP) === 0) {
    throw new SecurityError("internal_error", 503);
  }
  return connectingIP;
}

async function enforceChallengeRateLimit(
  request: Request,
  rateLimiter: ChallengeRateLimiter,
): Promise<void> {
  const connectingIP = requireCloudflareConnectingIP(request);
  const outcome = await rateLimiter.limit({ key: connectingIP });
  if (!outcome.success) {
    throw new SecurityError("rate_limited", 429);
  }
}

async function routeRequest(
  request: Request,
  model: () => VisionModel,
  installations: InstallationSecurityNamespace,
  logger: PrivacySafeLogger,
  challengeRateLimiter: ChallengeRateLimiter,
): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (
    pathname !== "/v1/analyze" &&
    pathname !== "/v1/attest/challenge" &&
    pathname !== "/v1/attest"
  ) {
    return privacySafeErrorResponse("NOT_FOUND", 404, null);
  }
  if (request.method !== "POST") {
    return privacySafeErrorResponse("METHOD_NOT_ALLOWED", 405, null);
  }

  const mediaType = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
  if (mediaType !== "application/json") {
    return privacySafeErrorResponse("INVALID_CONTENT_TYPE", 415, null);
  }

  let analyzeRequest: AnalyzeRequestV1 | undefined;
  try {
    if (pathname === "/v1/attest/challenge") {
      await enforceChallengeRateLimit(request, challengeRateLimiter);
      const body = await parseJSONBody(request);
      if (!isExactObject(body, ["keyId"])) {
        throw new SecurityError("key_invalid", 401);
      }
      const keyId = requireKeyId(body.keyId);
      const result = await installations.getByName(keyId).issueChallenge(keyId);
      return jsonResponse({ schemaVersion: 1, ...requireSuccessfulRPC(result) }, 200);
    }

    if (pathname === "/v1/attest") {
      const body = await parseJSONBody(request);
      if (!isExactObject(body, ["keyId", "challenge", "attestation"])) {
        throw new SecurityError("attestation_invalid", 401);
      }
      const keyId = requireKeyId(body.keyId);
      if (
        typeof body.challenge !== "string" ||
        body.challenge.length === 0 ||
        body.challenge.length > 4_096 ||
        typeof body.attestation !== "string"
      ) {
        throw new SecurityError("attestation_invalid", 401);
      }
      const attestation = decodeStrictBase64(body.attestation, 128 * 1_024);
      if (attestation === null) {
        throw new SecurityError("attestation_invalid", 401);
      }
      const result = await installations.getByName(keyId).attest({
        keyId,
        challenge: body.challenge,
        attestation,
      });
      requireSuccessfulRPC(result);
      return new Response(null, {
        status: 204,
        headers: { "cache-control": "no-store" },
      });
    }

    const body = await parseJSONBody(request);
    analyzeRequest = parseAnalyzeRequest(body);
    const keyId = requireKeyId(request.headers.get("x-app-attest-key-id"));
    const assertionHeader = request.headers.get("x-app-attest-assertion");
    if (assertionHeader === null) {
      throw new SecurityError("key_invalid", 401);
    }
    const assertion = decodeStrictBase64(assertionHeader, 64 * 1_024);
    if (assertion === null) {
      throw new SecurityError("assertion_invalid", 401);
    }
    const authorization = await installations.getByName(keyId).authorizeAnalyze({
      keyId,
      assertion,
      request: analyzeRequest,
    });
    requireSuccessfulRPC(authorization);

    const analysis = await model().analyze(analyzeRequest);
    if (!validateMealAnalysis(analysis, analyzeRequest.mode)) {
      throw new MealAnalyzerError("MODEL_INVALID_RESPONSE", 502);
    }
    return jsonResponse(analysis, 200);
  } catch (error) {
    const safeError =
      error instanceof MealAnalyzerError || error instanceof SecurityError
        ? error
        : new MealAnalyzerError("INTERNAL_ERROR", 500);
    const requestId = analyzeRequest?.requestId ?? null;
    if (safeError.status >= 500) {
      logger.error({
        event: "meal_analysis_error",
        code: safeError.code,
        status: safeError.status,
        requestId,
      });
    }
    return privacySafeErrorResponse(safeError.code, safeError.status, requestId);
  }
}

export function createTestWorker(
  model: VisionModel,
  installations: InstallationSecurityNamespace,
  logger: PrivacySafeLogger = consoleLogger,
  challengeRateLimiter: ChallengeRateLimiter = allowAllChallengeRateLimiter,
): TestWorker {
  return {
    fetch(request): Promise<Response> {
      return routeRequest(
        request,
        () => model,
        installations,
        logger,
        challengeRateLimiter,
      );
    },
  };
}

function productionModel(): VisionModel {
  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey === undefined || apiKey.length === 0) {
    throw new MealAnalyzerError("INTERNAL_ERROR", 500);
  }
  return new OpenAIVisionModel(new OpenAIResponsesClient(apiKey));
}

const worker = {
  fetch(request: Request, env: Env): Promise<Response> {
    const installations: InstallationSecurityNamespace = {
      getByName(keyId): InstallationSecurityRPC {
        return env.INSTALLATIONS.getByName(keyId);
      },
    };
    return routeRequest(
      request,
      productionModel,
      installations,
      consoleLogger,
      env.ATTEST_CHALLENGE_RATE_LIMITER,
    );
  },
} satisfies ExportedHandler<Env>;

export default worker;
