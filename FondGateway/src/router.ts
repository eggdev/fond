import {
  HttpRouter,
  HttpServerRequest,
  HttpServerResponse,
} from "@effect/platform";
import { Effect, Option } from "effect";

import {
  MAX_BARCODE_REQUEST_BODY_BYTES,
  MAX_FOOD_SEARCH_REQUEST_BODY_BYTES,
  MAX_REQUEST_BODY_BYTES,
  decodeAnalyzeRequest,
  decodeBarcodeLookupRequest,
  decodeFoodSearchRequest,
} from "./contracts.js";
import { BarcodeResolver } from "./barcodeResolver.js";
import {
  AuthorizationRejected,
  FoodLookupFailure,
  ModelFailure,
  RequestRejected,
  SecurityStateError,
} from "./errors.js";
import { decodeStrictBase64, isValidAppAttestKeyId } from "./appAttest.js";
import { InstallationSecurityCore } from "./securityCore.js";
import { VllmClient } from "./vllmClient.js";

const KNOWN_PATHS: Record<string, true> = {
  "/health": true,
  "/ready": true,
  "/v1/analyze": true,
  "/v1/barcode": true,
  "/v1/foods/search": true,
  "/v1/attest/challenge": true,
  "/v1/attest": true,
};

function jsonResponse(body: unknown, status: number) {
  return HttpServerResponse.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

function errorResponse(error: unknown, requestId: string | null) {
  const safe =
    error instanceof RequestRejected ||
    error instanceof AuthorizationRejected ||
    error instanceof SecurityStateError ||
    error instanceof ModelFailure ||
    error instanceof FoodLookupFailure
      ? error
      : { code: "INTERNAL_ERROR", status: 500 };
  return jsonResponse(
    {
      schemaVersion: 1,
      error: { code: safe.code, requestId },
    },
    safe.status,
  );
}

function hasExactlyKeys(
  value: unknown,
  keys: ReadonlyArray<string>,
): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const actual = Object.keys(value);
  return actual.length === keys.length && keys.every((key) => Object.hasOwn(value, key));
}

function readJSONBody(maximumBodyBytes = MAX_REQUEST_BODY_BYTES) {
  return Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest;
    const mediaType = request.headers["content-type"]
      ?.split(";", 1)[0]
      ?.trim()
      .toLowerCase();
    if (mediaType !== "application/json") {
      return yield* Effect.fail(new RequestRejected("INVALID_CONTENT_TYPE"));
    }

    const contentLength = request.headers["content-length"];
    if (contentLength !== undefined) {
      const parsed = Number(contentLength);
      if (Number.isFinite(parsed) && parsed > maximumBodyBytes) {
        return yield* Effect.fail(new RequestRejected("REQUEST_TOO_LARGE"));
      }
    }

    const text = yield* request.text.pipe(
      HttpServerRequest.withMaxBodySize(Option.some(maximumBodyBytes)),
      Effect.mapError(() => new RequestRejected("REQUEST_TOO_LARGE")),
    );
    if (new TextEncoder().encode(text).byteLength > maximumBodyBytes) {
      return yield* Effect.fail(new RequestRejected("REQUEST_TOO_LARGE"));
    }
    return yield* Effect.try({
      try: (): unknown => JSON.parse(text),
      catch: () => new RequestRejected("INVALID_JSON"),
    });
  });
}

const readAppAttestAssertion = Effect.gen(function* () {
  const request = yield* HttpServerRequest.HttpServerRequest;
  const keyId = request.headers["x-app-attest-key-id"];
  if (keyId === undefined || !isValidAppAttestKeyId(keyId)) {
    return yield* Effect.fail(new AuthorizationRejected("key_invalid"));
  }
  const assertionHeader = request.headers["x-app-attest-assertion"];
  if (assertionHeader === undefined) {
    return yield* Effect.fail(new AuthorizationRejected("key_invalid"));
  }
  const assertion = decodeStrictBase64(assertionHeader, 64 * 1_024);
  if (assertion === null) {
    return yield* Effect.fail(new AuthorizationRejected("assertion_invalid"));
  }
  return { keyId, assertion };
});

const challengeHandler = Effect.gen(function* () {
  const security = yield* InstallationSecurityCore;
  yield* security.enforceRateLimit;
  const body = yield* readJSONBody();
  if (
    !hasExactlyKeys(body, ["keyId"]) ||
    typeof body.keyId !== "string" ||
    !isValidAppAttestKeyId(body.keyId)
  ) {
    return yield* Effect.fail(new AuthorizationRejected("key_invalid"));
  }
  const challenge = yield* security.issueChallenge(body.keyId);
  return yield* jsonResponse({ schemaVersion: 1, ...challenge }, 200);
}).pipe(Effect.catchAll((error) => errorResponse(error, null)));

const attestHandler = Effect.gen(function* () {
  const security = yield* InstallationSecurityCore;
  yield* security.enforceRateLimit;
  const body = yield* readJSONBody();
  if (
    !hasExactlyKeys(body, ["keyId", "challenge", "attestation"]) ||
    typeof body.keyId !== "string" ||
    !isValidAppAttestKeyId(body.keyId) ||
    typeof body.challenge !== "string" ||
    body.challenge.length === 0 ||
    body.challenge.length > 4_096 ||
    typeof body.attestation !== "string"
  ) {
    return yield* Effect.fail(new AuthorizationRejected("attestation_invalid"));
  }
  const attestation = decodeStrictBase64(body.attestation, 128 * 1_024);
  if (attestation === null) {
    return yield* Effect.fail(new AuthorizationRejected("attestation_invalid"));
  }
  yield* security.attest({
    keyId: body.keyId,
    challenge: body.challenge,
    attestation,
  });
  return HttpServerResponse.empty({
    status: 204,
    headers: { "cache-control": "no-store" },
  });
}).pipe(Effect.catchAll((error) => errorResponse(error, null)));

const analyzeHandler = Effect.suspend(() => {
  let requestId: string | null = null;
  return Effect.gen(function* () {
    const security = yield* InstallationSecurityCore;
    yield* security.enforceRateLimit;
    const body = yield* readJSONBody();
    const request = yield* decodeAnalyzeRequest(body);
    requestId = request.requestId;
    const { keyId, assertion } = yield* readAppAttestAssertion;
    yield* security.authorizeAnalyze({ keyId, assertion, request });
    const model = yield* VllmClient;
    const analysis = yield* model.analyze(request);
    return yield* jsonResponse(analysis, 200);
  }).pipe(Effect.catchAll((error) => errorResponse(error, requestId)));
});

const barcodeHandler = Effect.suspend(() => {
  let requestId: string | null = null;
  return Effect.gen(function* () {
    const security = yield* InstallationSecurityCore;
    yield* security.enforceRateLimit;
    const body = yield* readJSONBody(MAX_BARCODE_REQUEST_BODY_BYTES);
    const request = yield* decodeBarcodeLookupRequest(body);
    requestId = request.requestId;
    const { keyId, assertion } = yield* readAppAttestAssertion;
    yield* security.authorizeBarcode({ keyId, assertion, request });
    const resolver = yield* BarcodeResolver;
    const candidates = yield* resolver.resolve(request.barcode);
    return yield* jsonResponse({
      schemaVersion: 1,
      barcode: request.barcode,
      candidates,
    }, 200);
  }).pipe(Effect.catchAll((error) => errorResponse(error, requestId)));
});

const foodSearchHandler = Effect.suspend(() => {
  let requestId: string | null = null;
  return Effect.gen(function* () {
    const security = yield* InstallationSecurityCore;
    yield* security.enforceRateLimit;
    const body = yield* readJSONBody(MAX_FOOD_SEARCH_REQUEST_BODY_BYTES);
    const request = yield* decodeFoodSearchRequest(body);
    requestId = request.requestId;
    const { keyId, assertion } = yield* readAppAttestAssertion;
    yield* security.authorizeFoodSearch({ keyId, assertion, request });
    const resolver = yield* BarcodeResolver;
    const candidates = yield* resolver.searchByName(request.query);
    if (candidates.length === 0) {
      return yield* Effect.fail(new FoodLookupFailure("FOOD_NOT_FOUND"));
    }
    return yield* jsonResponse({
      schemaVersion: 1,
      query: request.query,
      candidates,
    }, 200);
  }).pipe(Effect.catchAll((error) => errorResponse(error, requestId)));
});

const livenessHandler = jsonResponse({ status: "ok" }, 200).pipe(
  Effect.catchAll(() => HttpServerResponse.empty({ status: 500 })),
);

const readinessHandler = Effect.gen(function* () {
  const security = yield* InstallationSecurityCore;
  yield* security.checkHealth;
  const model = yield* VllmClient;
  yield* model.checkHealth;
  return yield* jsonResponse({ status: "ready" }, 200);
}).pipe(
  Effect.catchAll(() => jsonResponse({ status: "unready" }, 503)),
);

const fallbackHandler = Effect.gen(function* () {
  const request = yield* HttpServerRequest.HttpServerRequest;
  const pathname = new URL(request.url, "http://127.0.0.1").pathname;
  const rejected = new RequestRejected(
    Object.hasOwn(KNOWN_PATHS, pathname) ? "METHOD_NOT_ALLOWED" : "NOT_FOUND",
  );
  return yield* errorResponse(rejected, null);
});

export function makeGatewayRouter() {
  return HttpRouter.empty.pipe(
    HttpRouter.get("/health", livenessHandler),
    HttpRouter.get("/ready", readinessHandler),
    HttpRouter.post("/v1/attest/challenge", challengeHandler),
    HttpRouter.post("/v1/attest", attestHandler),
    HttpRouter.post("/v1/analyze", analyzeHandler),
    HttpRouter.post("/v1/barcode", barcodeHandler),
    HttpRouter.post("/v1/foods/search", foodSearchHandler),
    HttpRouter.all("/*", fallbackHandler),
  );
}
