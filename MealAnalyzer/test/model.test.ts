import {
  APIConnectionError,
  APIConnectionTimeoutError,
  APIError,
  APIUserAbortError,
} from "openai";
import { describe, expect, it } from "vitest";

import type {
  AnalyzeRequestV1,
  MealAnalysisV1,
} from "../src/contracts.js";
import { mealAnalysisV1Schema } from "../src/contracts.js";
import { MealAnalyzerError } from "../src/errors.js";
import {
  OPENAI_MODEL,
  OpenAIResponsesClient,
  OpenAIVisionModel,
  classifyOpenAIError,
  type ResponsesClient,
  type ResponsesRequest,
  type ResponsesResult,
} from "../src/model.js";

const request = (mode: AnalyzeRequestV1["mode"]): AnalyzeRequestV1 => ({
  schemaVersion: 1,
  requestId: "123e4567-e89b-42d3-a456-426614174000",
  mode,
  imageBase64: "/9j/2Q==",
  mimeType: "image/jpeg",
  imageSHA256: "32461d5bd1773012acef0ba15636752949bd7c2ce50f9172159d9f56cf0dd9af",
  hints: "one tablespoon olive oil",
  challenge: "private-attestation-challenge",
});

const mealAnalysis = (): MealAnalysisV1 => ({
  schemaVersion: 1,
  model: OPENAI_MODEL,
  items: [
    {
      name: "Eggs",
      amount: 2,
      unit: "large eggs",
      calories: 144,
      proteinGrams: 12.6,
      carbohydrateGrams: 0.7,
      fatGrams: 9.5,
      confidence: "high",
    },
  ],
  nutritionLabel: null,
  calorieRange: { lower: 130, upper: 170 },
  clarificationPrompts: [],
});

const labelAnalysis = (): MealAnalysisV1 => ({
  ...mealAnalysis(),
  items: [],
  nutritionLabel: {
    servingSizeAmount: 28,
    servingSizeUnit: "g",
    servingsPerContainer: 4,
    caloriesPerServing: 150,
    proteinGramsPerServing: 2,
    carbohydrateGramsPerServing: 18,
    fatGramsPerServing: 8,
    confidence: "medium",
  },
  calorieRange: { lower: 150, upper: 150 },
});

function completed(output: unknown): ResponsesResult {
  const outputText = typeof output === "string" ? output : JSON.stringify(output);
  return {
    status: "completed",
    incomplete_details: null,
    output: [
      {
        type: "message",
        content: [{ type: "output_text", text: outputText }],
      },
    ],
    output_text: outputText,
  };
}

class FakeResponsesClient implements ResponsesClient {
  readonly calls: Array<{ request: ResponsesRequest; signal: AbortSignal }> = [];

  constructor(private readonly result: ResponsesResult) {}

  async create(request: ResponsesRequest, signal: AbortSignal): Promise<ResponsesResult> {
    this.calls.push({ request, signal });
    return this.result;
  }
}

describe("OpenAIVisionModel", () => {
  it.each([
    ["meal", "auto", mealAnalysis()],
    ["nutrition_label", "high", labelAnalysis()],
  ] as const)("sends a current Responses API %s request with %s image detail", async (mode, detail, output) => {
    const client = new FakeResponsesClient(completed(output));
    const model = new OpenAIVisionModel(client);

    await expect(model.analyze(request(mode))).resolves.toEqual(output);

    expect(client.calls).toHaveLength(1);
    const call = client.calls[0]!;
    expect(call.request).toMatchObject({
      model: "gpt-4.1-mini",
      store: false,
      input: [
        {
          role: "user",
          content: [
            { type: "input_text" },
            {
              type: "input_image",
              image_url: "data:image/jpeg;base64,/9j/2Q==",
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
    });
    expect(call.request.text.format.schema).toBe(mealAnalysisV1Schema);
    expect(JSON.stringify(call.request)).not.toContain("private-attestation-challenge");
    expect(JSON.stringify(call.request)).not.toContain(requestIdFrom(request(mode)));
  });

  it("rejects a model refusal without exposing its text", async () => {
    const client = new FakeResponsesClient({
      status: "completed",
      incomplete_details: null,
      output: [
        {
          type: "message",
          content: [{ type: "refusal", refusal: "private refusal details" }],
        },
      ],
      output_text: "",
    });

    await expect(new OpenAIVisionModel(client).analyze(request("meal"))).rejects.toEqual(
      expect.objectContaining({ code: "MODEL_REFUSED", message: "Meal analysis failed" }),
    );
  });

  it("rejects incomplete output", async () => {
    const client = new FakeResponsesClient({
      status: "incomplete",
      incomplete_details: { reason: "max_output_tokens" },
      output: [],
      output_text: "partial private output",
    });

    await expect(new OpenAIVisionModel(client).analyze(request("meal"))).rejects.toEqual(
      expect.objectContaining({ code: "MODEL_INCOMPLETE" }),
    );
  });

  it("rejects invalid JSON", async () => {
    const client = new FakeResponsesClient(completed("{invalid"));
    await expect(new OpenAIVisionModel(client).analyze(request("meal"))).rejects.toEqual(
      expect.objectContaining({ code: "MODEL_INVALID_RESPONSE" }),
    );
  });

  it("revalidates malformed structured output with AJV", async () => {
    const malformed = mealAnalysis() as unknown as Record<string, unknown>;
    malformed.extra = "not allowed";
    const client = new FakeResponsesClient(completed(malformed));

    await expect(new OpenAIVisionModel(client).analyze(request("meal"))).rejects.toEqual(
      expect.objectContaining({ code: "MODEL_INVALID_RESPONSE" }),
    );
  });

  it("rejects model output that spoofs server provenance", async () => {
    const spoofed = { ...mealAnalysis(), model: "attacker-controlled-model" };
    const client = new FakeResponsesClient(completed(spoofed));

    await expect(new OpenAIVisionModel(client).analyze(request("meal"))).rejects.toEqual(
      expect.objectContaining({ code: "MODEL_INVALID_RESPONSE" }),
    );
    expect(mealAnalysisV1Schema.properties.model).toEqual({
      type: "string",
      enum: [OPENAI_MODEL],
    });
  });

  it("enforces capture-mode response invariants", async () => {
    const client = new FakeResponsesClient(completed(labelAnalysis()));
    await expect(new OpenAIVisionModel(client).analyze(request("meal"))).rejects.toEqual(
      expect.objectContaining({ code: "MODEL_INVALID_RESPONSE" }),
    );
  });

  it("maps a timed-out injected client to a stable privacy-safe error", async () => {
    const client: ResponsesClient = {
      create(_request, signal): Promise<ResponsesResult> {
        const { promise, reject } = Promise.withResolvers<ResponsesResult>();
        signal.addEventListener(
          "abort",
          () => reject(new DOMException("private timeout detail", "AbortError")),
          { once: true },
        );
        return promise;
      },
    };

    await expect(new OpenAIVisionModel(client, 1).analyze(request("meal"))).rejects.toEqual(
      expect.objectContaining({ code: "MODEL_TIMEOUT", message: "Meal analysis failed" }),
    );
  });

  it("maps a caller abort through the real OpenAI SDK boundary to timeout", async () => {
    let fetchCalls = 0;
    const fakeFetch: typeof fetch = (input, init) => {
      fetchCalls += 1;
      const { promise, reject } = Promise.withResolvers<Response>();
      const signal = init?.signal ?? (input instanceof Request ? input.signal : null);
      const rejectAbort = (): void => reject(signal?.reason);
      if (signal?.aborted === true) {
        rejectAbort();
      } else {
        signal?.addEventListener("abort", rejectAbort, { once: true });
      }
      return promise;
    };
    const client = new OpenAIResponsesClient("test-key", {
      fetch: fakeFetch,
      timeoutMs: 1_000,
    });

    await expect(new OpenAIVisionModel(client, 1).analyze(request("meal"))).rejects.toEqual(
      expect.objectContaining({
        code: "MODEL_TIMEOUT",
        status: 504,
        message: "Meal analysis failed",
      }),
    );
    expect(fetchCalls).toBe(1);
  });

  it.each([
    [new APIConnectionTimeoutError({ message: "private" }), "MODEL_TIMEOUT"],
    [new APIUserAbortError(), "MODEL_TIMEOUT"],
    [new APIConnectionError({ message: "private" }), "MODEL_NETWORK_ERROR"],
    [new APIError(500, { message: "private" }, "private", new Headers()), "MODEL_UPSTREAM_ERROR"],
    [new Error("private"), "MODEL_UPSTREAM_ERROR"],
  ] as const)("classifies typed OpenAI errors as %s", (error, code) => {
    const classified = classifyOpenAIError(error);
    expect(classified).toBeInstanceOf(MealAnalyzerError);
    expect(classified).toMatchObject({ code, message: "Meal analysis failed" });
    expect(classified.message).not.toContain("private");
  });
});

function requestIdFrom(value: AnalyzeRequestV1): string {
  return value.requestId;
}
