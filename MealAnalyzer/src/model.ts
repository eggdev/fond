import OpenAI, {
  APIConnectionError,
  APIConnectionTimeoutError,
  APIError,
  APIUserAbortError,
} from "openai";
import type { ResponseCreateParamsNonStreaming } from "openai/resources/responses/responses";

import {
  OPENAI_MODEL,
  mealAnalysisV1Schema,
  validateMealAnalysis,
  type AnalyzeRequestV1,
  type MealAnalysisV1,
} from "./contracts.js";
import { MealAnalyzerError } from "./errors.js";

export { OPENAI_MODEL } from "./contracts.js";
const DEFAULT_TIMEOUT_MS = 20_000;

export interface VisionModel {
  analyze(request: AnalyzeRequestV1): Promise<MealAnalysisV1>;
}

export interface ResponsesRequest {
  model: typeof OPENAI_MODEL;
  store: false;
  input: [
    {
      role: "user";
      content: [
        { type: "input_text"; text: string },
        {
          type: "input_image";
          image_url: string;
          detail: "auto" | "high";
        },
      ];
    },
  ];
  text: {
    format: {
      type: "json_schema";
      name: "meal_analysis_v1";
      strict: true;
      schema: typeof mealAnalysisV1Schema;
    };
  };
}

export interface ResponsesResult {
  status: string;
  incomplete_details: { reason?: string } | null;
  output: Array<{
    type: string;
    content?: Array<{
      type: string;
      text?: string;
      refusal?: string;
    }>;
  }>;
  output_text: string;
}

export interface ResponsesClient {
  create(request: ResponsesRequest, signal: AbortSignal): Promise<ResponsesResult>;
}

export class OpenAIResponsesClient implements ResponsesClient {
  readonly #client: OpenAI;

  constructor(
    apiKey: string,
    options: {
      timeoutMs?: number;
      fetch?: typeof fetch;
    } = {},
  ) {
    this.#client = new OpenAI({
      apiKey,
      maxRetries: 0,
      logLevel: "off",
      timeout: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
    });
  }

  async create(request: ResponsesRequest, signal: AbortSignal): Promise<ResponsesResult> {
    const response = await this.#client.responses.create(
      request satisfies ResponseCreateParamsNonStreaming,
      { signal },
    );

    return {
      status: response.status ?? "failed",
      incomplete_details: response.incomplete_details,
      output: response.output.map((item) =>
        item.type === "message"
          ? {
              type: item.type,
              content: item.content.map((content) =>
                content.type === "refusal"
                  ? { type: content.type, refusal: content.refusal }
                  : { type: content.type, text: content.text },
              ),
            }
          : { type: item.type },
      ),
      output_text: response.output_text,
    };
  }
}

export function classifyOpenAIError(error: unknown): MealAnalyzerError {
  if (error instanceof MealAnalyzerError) {
    return error;
  }
  if (
    error instanceof APIConnectionTimeoutError ||
    error instanceof APIUserAbortError ||
    (error instanceof DOMException && error.name === "AbortError")
  ) {
    return new MealAnalyzerError("MODEL_TIMEOUT", 504);
  }
  if (error instanceof APIConnectionError) {
    return new MealAnalyzerError("MODEL_NETWORK_ERROR", 502);
  }
  if (error instanceof APIError) {
    return new MealAnalyzerError("MODEL_UPSTREAM_ERROR", 502);
  }
  return new MealAnalyzerError("MODEL_UPSTREAM_ERROR", 502);
}

export class OpenAIVisionModel implements VisionModel {
  constructor(
    private readonly client: ResponsesClient,
    private readonly timeoutMs = DEFAULT_TIMEOUT_MS,
  ) {}

  async analyze(request: AnalyzeRequestV1): Promise<MealAnalysisV1> {
    const detail = request.captureMode === "nutrition_label" ? "high" : "auto";
    const prompt = [
      request.captureMode === "nutrition_label"
        ? "Read the visible nutrition label. Return nutritionLabel as an object and items as an empty array."
        : "Estimate the visible foods and portions. Return nutritionLabel as null.",
      "Return only data matching the supplied JSON Schema. Use null for unavailable nutrition values.",
      request.hints === null ? "No user hints were provided." : `User-provided hints: ${request.hints}`,
    ].join("\n");

    const modelRequest: ResponsesRequest = {
      model: OPENAI_MODEL,
      store: false,
      input: [
        {
          role: "user",
          content: [
            { type: "input_text", text: prompt },
            {
              type: "input_image",
              image_url: `data:${request.mimeType};base64,${request.imageBase64}`,
              detail,
            },
          ],
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "meal_analysis_v1",
          strict: true,
          schema: mealAnalysisV1Schema,
        },
      },
    };

    let response: ResponsesResult;
    try {
      response = await this.client.create(modelRequest, AbortSignal.timeout(this.timeoutMs));
    } catch (error) {
      throw classifyOpenAIError(error);
    }

    if (response.status !== "completed") {
      throw new MealAnalyzerError("MODEL_INCOMPLETE", 502);
    }

    const refused = response.output.some(
      (item) => item.content?.some((content) => content.type === "refusal") === true,
    );
    if (refused) {
      throw new MealAnalyzerError("MODEL_REFUSED", 502);
    }

    let value: unknown;
    try {
      value = JSON.parse(response.output_text);
    } catch {
      throw new MealAnalyzerError("MODEL_INVALID_RESPONSE", 502);
    }

    if (!validateMealAnalysis(value, request.captureMode)) {
      throw new MealAnalyzerError("MODEL_INVALID_RESPONSE", 502);
    }

    return { ...value, model: OPENAI_MODEL };
  }
}
