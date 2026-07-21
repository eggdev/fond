import {
  MAX_REQUEST_BODY_BYTES,
  parseAnalyzeRequest,
  validateMealAnalysis,
  type AnalyzeRequestV1,
  type MealAnalysisV1,
} from "./contracts.js";
import {
  MealAnalyzerError,
  type MealAnalyzerErrorCode,
} from "./errors.js";
import type { VisionModel } from "./model.js";

export type { VisionModel } from "./model.js";

export interface PrivacySafeLogEvent {
  event: "meal_analysis_error";
  code: MealAnalyzerErrorCode;
  status: number;
  requestId: string | null;
}

export interface PrivacySafeLogger {
  error(event: PrivacySafeLogEvent): void;
}

interface TestWorker {
  fetch(request: Request): Promise<Response>;
}

const consoleLogger: PrivacySafeLogger = {
  error(event): void {
    console.error(event);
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
  code: MealAnalyzerErrorCode,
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

async function routeTestRequest(
  request: Request,
  model: VisionModel,
  logger: PrivacySafeLogger,
): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname !== "/v1/analyze") {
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
    const rawBody = await readBoundedBody(request);
    let untrustedBody: unknown;
    try {
      untrustedBody = JSON.parse(rawBody);
    } catch {
      throw new MealAnalyzerError("INVALID_JSON", 400);
    }

    analyzeRequest = parseAnalyzeRequest(untrustedBody);
    const analysis = await model.analyze(analyzeRequest);
    if (!validateMealAnalysis(analysis, analyzeRequest.captureMode)) {
      throw new MealAnalyzerError("MODEL_INVALID_RESPONSE", 502);
    }
    return jsonResponse(analysis, 200);
  } catch (error) {
    const safeError =
      error instanceof MealAnalyzerError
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

/**
 * Task 8's explicit unauthenticated seam. Production requests remain fail-closed
 * until Task 9 replaces this factory with verified App Attest middleware.
 */
export function createTestWorker(
  model: VisionModel,
  logger: PrivacySafeLogger = consoleLogger,
): TestWorker {
  return {
    fetch(request): Promise<Response> {
      return routeTestRequest(request, model, logger);
    },
  };
}

const worker = {
  fetch(_request: Request, _env: Env, _ctx: ExecutionContext): Response {
    return privacySafeErrorResponse("AUTH_NOT_CONFIGURED", 503, null);
  },
} satisfies ExportedHandler<Env>;

export default worker;
