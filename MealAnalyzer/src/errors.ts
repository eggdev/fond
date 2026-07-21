export type MealAnalyzerErrorCode =
  | "AUTH_NOT_CONFIGURED"
  | "INVALID_CONTENT_TYPE"
  | "REQUEST_TOO_LARGE"
  | "INVALID_JSON"
  | "INVALID_REQUEST"
  | "UNSUPPORTED_IMAGE_TYPE"
  | "INVALID_IMAGE"
  | "IMAGE_TOO_LARGE"
  | "MODEL_REFUSED"
  | "MODEL_INCOMPLETE"
  | "MODEL_INVALID_RESPONSE"
  | "MODEL_TIMEOUT"
  | "MODEL_NETWORK_ERROR"
  | "MODEL_UPSTREAM_ERROR"
  | "NOT_FOUND"
  | "METHOD_NOT_ALLOWED"
  | "INTERNAL_ERROR";

export class MealAnalyzerError extends Error {
  readonly code: MealAnalyzerErrorCode;
  readonly status: number;

  constructor(
    code: MealAnalyzerErrorCode,
    status: number,
    message = "Meal analysis failed",
  ) {
    super(message);
    this.name = "MealAnalyzerError";
    this.code = code;
    this.status = status;
  }
}
