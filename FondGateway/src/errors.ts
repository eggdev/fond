import { Data } from "effect";

export type RequestRejectionCode =
  | "INVALID_CONTENT_TYPE"
  | "REQUEST_TOO_LARGE"
  | "INVALID_JSON"
  | "INVALID_REQUEST"
  | "UNSUPPORTED_IMAGE_TYPE"
  | "INVALID_IMAGE"
  | "IMAGE_TOO_LARGE"
  | "NOT_FOUND"
  | "METHOD_NOT_ALLOWED"
  | "INVALID_BARCODE";

const REQUEST_STATUS: Record<RequestRejectionCode, number> = {
  INVALID_CONTENT_TYPE: 415,
  REQUEST_TOO_LARGE: 413,
  INVALID_JSON: 400,
  INVALID_REQUEST: 400,
  UNSUPPORTED_IMAGE_TYPE: 415,
  INVALID_IMAGE: 400,
  IMAGE_TOO_LARGE: 413,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  INVALID_BARCODE: 400,
};

export class RequestRejected extends Data.TaggedClass("RequestRejected")<{
  readonly code: RequestRejectionCode;
  readonly status: number;
}> {
  constructor(code: RequestRejectionCode) {
    super({ code, status: REQUEST_STATUS[code] });
  }
}

export type AuthorizationRejectionCode =
  | "key_invalid"
  | "challenge_invalid"
  | "attestation_invalid"
  | "assertion_invalid"
  | "image_hash_mismatch"
  | "replay_detected"
  | "rate_limited";

const AUTHORIZATION_STATUS: Record<AuthorizationRejectionCode, number> = {
  key_invalid: 401,
  challenge_invalid: 401,
  attestation_invalid: 401,
  assertion_invalid: 401,
  image_hash_mismatch: 401,
  replay_detected: 409,
  rate_limited: 429,
};

export class AuthorizationRejected extends Data.TaggedClass("AuthorizationRejected")<{
  readonly code: AuthorizationRejectionCode;
  readonly status: number;
}> {
  constructor(code: AuthorizationRejectionCode) {
    super({ code, status: AUTHORIZATION_STATUS[code] });
  }
}

export type SecurityStateErrorCode =
  | "SECURITY_TRANSACTION_FAILED"
  | "SECURITY_STORAGE_UNAVAILABLE";

export class SecurityStateError extends Data.TaggedClass("SecurityStateError")<{
  readonly code: SecurityStateErrorCode;
  readonly status: 500;
}> {
  constructor(code: SecurityStateErrorCode) {
    super({ code, status: 500 });
  }
}

export type ModelFailureCode =
  | "MODEL_UNAVAILABLE"
  | "MODEL_REFUSED"
  | "MODEL_INCOMPLETE"
  | "MODEL_INVALID_RESPONSE"
  | "MODEL_TIMEOUT"
  | "MODEL_NETWORK_ERROR"
  | "MODEL_UPSTREAM_ERROR";

const MODEL_STATUS: Record<ModelFailureCode, number> = {
  MODEL_UNAVAILABLE: 503,
  MODEL_REFUSED: 502,
  MODEL_INCOMPLETE: 502,
  MODEL_INVALID_RESPONSE: 502,
  MODEL_TIMEOUT: 504,
  MODEL_NETWORK_ERROR: 502,
  MODEL_UPSTREAM_ERROR: 502,
};

export class ModelFailure extends Data.TaggedClass("ModelFailure")<{
  readonly code: ModelFailureCode;
  readonly status: number;
}> {
  constructor(code: ModelFailureCode) {
    super({ code, status: MODEL_STATUS[code] });
  }
}

export type FoodLookupFailureCode =
  | "BARCODE_NOT_FOUND"
  | "FOOD_NOT_FOUND"
  | "FOOD_SEARCH_UNCONFIGURED"
  | "FOOD_PROVIDER_TIMEOUT"
  | "FOOD_PROVIDER_NETWORK_ERROR"
  | "FOOD_PROVIDER_UPSTREAM_ERROR"
  | "FOOD_PROVIDER_INVALID_RESPONSE";

const FOOD_LOOKUP_STATUS: Record<FoodLookupFailureCode, number> = {
  BARCODE_NOT_FOUND: 404,
  FOOD_NOT_FOUND: 404,
  // Not the same as "this food does not exist": the catalogue was never
  // reachable. 503 keeps it retryable on the client instead of collapsing into
  // a definitive no-match.
  FOOD_SEARCH_UNCONFIGURED: 503,
  FOOD_PROVIDER_TIMEOUT: 504,
  FOOD_PROVIDER_NETWORK_ERROR: 502,
  FOOD_PROVIDER_UPSTREAM_ERROR: 502,
  FOOD_PROVIDER_INVALID_RESPONSE: 502,
};

export class FoodLookupFailure extends Data.TaggedClass("FoodLookupFailure")<{
  readonly code: FoodLookupFailureCode;
  readonly status: number;
}> {
  constructor(code: FoodLookupFailureCode) {
    super({ code, status: FOOD_LOOKUP_STATUS[code] });
  }
}

export type StartupErrorCode =
  | "INVALID_CONFIGURATION"
  | "DEPENDENCY_UNAVAILABLE"
  | "STARTUP_FAILED";

export class StartupError extends Data.TaggedClass("StartupError")<{
  readonly code: StartupErrorCode;
  readonly status: number;
}> {
  constructor(code: StartupErrorCode) {
    super({ code, status: code === "DEPENDENCY_UNAVAILABLE" ? 503 : 500 });
  }
}
