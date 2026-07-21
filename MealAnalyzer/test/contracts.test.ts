import { Buffer } from "node:buffer";
import { describe, expect, it } from "vitest";

import {
  MAX_DECODED_IMAGE_BYTES,
  MAX_REQUEST_BODY_BYTES,
  parseAnalyzeRequest,
  validateMealAnalysis,
  type AnalyzeRequestV1,
  type CaptureMode,
  type MealAnalysisV1,
} from "../src/contracts.js";
import { MealAnalyzerError } from "../src/errors.js";
import defaultWorker, {
  createTestWorker,
  type InstallationSecurityNamespace,
  type PrivacySafeLogger,
  type VisionModel,
} from "../src/index.js";

const requestId = "123e4567-e89b-42d3-a456-426614174000";

function jpegBase64(byteLength: number): string {
  const bytes = Buffer.alloc(byteLength);
  bytes.set([0xff, 0xd8, 0xff]);
  return bytes.toString("base64");
}

const mealAnalysis = (): MealAnalysisV1 => ({
  schemaVersion: 1,
  model: "gpt-4.1-mini",
  items: [
    {
      name: "Chicken salad",
      amount: 1,
      unit: "bowl",
      calories: 420,
      proteinGrams: 35,
      carbohydrateGrams: 18,
      fatGrams: 22,
      confidence: "high",
    },
  ],
  nutritionLabel: null,
  calorieRange: { lower: 380, upper: 470 },
  clarificationPrompts: [{ code: "dressing", question: "How much dressing was used?" }],
});

const labelAnalysis = (): MealAnalysisV1 => ({
  ...mealAnalysis(),
  items: [],
  nutritionLabel: {
    servingSizeAmount: 30,
    servingSizeUnit: "g",
    servingsPerContainer: null,
    caloriesPerServing: 120,
    proteinGramsPerServing: 3,
    carbohydrateGramsPerServing: 20,
    fatGramsPerServing: 3,
    confidence: "high",
  },
  calorieRange: { lower: 120, upper: 120 },
  clarificationPrompts: [],
});

function analyzeRequest(
  overrides: Partial<Record<keyof AnalyzeRequestV1, unknown>> = {},
): Record<string, unknown> {
  return {
    schemaVersion: 1,
    requestId,
    mode: "meal",
    imageBase64: "/9j/2Q==",
    mimeType: "image/jpeg",
    imageSHA256: "32461d5bd1773012acef0ba15636752949bd7c2ce50f9172159d9f56cf0dd9af",
    hints: null,
    challenge: "test-only-challenge",
    ...overrides,
  };
}

function expectRequestRejection(
  overrides: Partial<Record<keyof AnalyzeRequestV1, unknown>>,
  code = "INVALID_REQUEST",
): void {
  expect(() => parseAnalyzeRequest(analyzeRequest(overrides))).toThrow(
    expect.objectContaining({ code }),
  );
}

describe("AnalyzeRequestV1", () => {
  it.each([
    ["meal", null],
    ["nutrition_label", "front label is blurry"],
  ] as const)("accepts a valid %s request", (mode, hints) => {
    expect(parseAnalyzeRequest(analyzeRequest({ mode, hints }))).toEqual(
      analyzeRequest({ mode, hints }),
    );
  });

  it("rejects unsupported request schema versions", () => {
    expectRequestRejection({ schemaVersion: 2 });
  });

  it("rejects missing nullable hints", () => {
    const value = analyzeRequest();
    delete value.hints;
    expect(() => parseAnalyzeRequest(value)).toThrow(
      expect.objectContaining({ code: "INVALID_REQUEST" }),
    );
  });

  it("rejects extra request properties", () => {
    expect(() => parseAnalyzeRequest({ ...analyzeRequest(), extra: true })).toThrow(
      expect.objectContaining({ code: "INVALID_REQUEST" }),
    );
  });

  it("rejects unknown capture modes", () => {
    expectRequestRejection({ mode: "receipt" });
  });

  it("rejects non-UUID request IDs", () => {
    expectRequestRejection({ requestId: "not-a-uuid" });
  });

  it("rejects unsupported MIME types", () => {
    expectRequestRejection({ mimeType: "image/png" }, "UNSUPPORTED_IMAGE_TYPE");
  });

  it("requires a lowercase SHA-256 image digest", () => {
    expectRequestRejection({ imageSHA256: undefined });
    expectRequestRejection({ imageSHA256: "A".repeat(64) });
    expectRequestRejection({ imageSHA256: "0".repeat(63) });
  });

  it("rejects malformed base64", () => {
    expectRequestRejection({ imageBase64: "not base64!?" }, "INVALID_IMAGE");
  });

  it("enforces nullable hint and challenge maxima by UTF-16 code unit", () => {
    const emojiHints = "😀".repeat(1_000);
    const challenge = "界".repeat(4_096);
    expect(parseAnalyzeRequest(analyzeRequest({ hints: emojiHints, challenge }))).toEqual(
      analyzeRequest({ hints: emojiHints, challenge }),
    );
    expectRequestRejection({ hints: `${emojiHints}a` });
    expectRequestRejection({ challenge: `${challenge}a` });
  });

  it("rejects valid base64 whose decoded bytes are not a JPEG", () => {
    expectRequestRejection(
      { imageBase64: Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString("base64") },
      "INVALID_IMAGE",
    );
  });

  it("rejects a truncated JPEG magic prefix", () => {
    expectRequestRejection(
      { imageBase64: Buffer.from([0xff, 0xd8]).toString("base64") },
      "INVALID_IMAGE",
    );
  });

  it("accepts a JPEG at the decoded 4 MB boundary", () => {
    const imageBase64 = jpegBase64(MAX_DECODED_IMAGE_BYTES);
    expect(parseAnalyzeRequest(analyzeRequest({ imageBase64 })).imageBase64).toBe(imageBase64);
  });

  it("rejects a JPEG one byte over the decoded 4 MB boundary", () => {
    const imageBase64 = jpegBase64(MAX_DECODED_IMAGE_BYTES + 1);
    expectRequestRejection({ imageBase64 }, "IMAGE_TOO_LARGE");
  });
});

describe("MealAnalysisV1", () => {
  it.each([
    ["meal", mealAnalysis()],
    ["nutrition_label", labelAnalysis()],
  ] as const)("accepts a valid %s response", (mode, analysis) => {
    expect(validateMealAnalysis(analysis, mode)).toBe(true);
  });

  it("rejects extra properties", () => {
    expect(validateMealAnalysis({ ...mealAnalysis(), extra: true }, "meal")).toBe(false);
  });

  it.each([
    [
      "item",
      (): unknown => {
        const value = mealAnalysis();
        Object.assign(value.items[0]!, { extra: true });
        return value;
      },
      "meal",
    ],
    [
      "nutrition label",
      (): unknown => {
        const value = labelAnalysis();
        Object.assign(value.nutritionLabel!, { extra: true });
        return value;
      },
      "nutrition_label",
    ],
    [
      "calorie range",
      (): unknown => {
        const value = mealAnalysis();
        Object.assign(value.calorieRange, { extra: true });
        return value;
      },
      "meal",
    ],
    [
      "clarification prompt",
      (): unknown => {
        const value = mealAnalysis();
        Object.assign(value.clarificationPrompts[0]!, { extra: true });
        return value;
      },
      "meal",
    ],
  ] as const)("rejects extra properties on %s objects", (_name, makeValue, mode) => {
    expect(validateMealAnalysis(makeValue(), mode)).toBe(false);
  });

  it("rejects negative calories", () => {
    const value = mealAnalysis();
    value.items[0]!.calories = -1;
    expect(validateMealAnalysis(value, "meal")).toBe(false);
  });

  it("rejects inverted calorie ranges", () => {
    const value = mealAnalysis();
    value.calorieRange = { lower: 500, upper: 400 };
    expect(validateMealAnalysis(value, "meal")).toBe(false);
  });

  it("rejects unsupported response schema versions", () => {
    expect(validateMealAnalysis({ ...mealAnalysis(), schemaVersion: 2 }, "meal")).toBe(false);
  });

  it("rejects missing nullable macro fields", () => {
    const value = structuredClone(mealAnalysis()) as unknown as Record<string, unknown>;
    delete (value.items as Array<Record<string, unknown>>)[0]!.proteinGrams;
    expect(validateMealAnalysis(value, "meal")).toBe(false);
  });

  it("rejects missing nullable nutrition-label fields", () => {
    const value = structuredClone(labelAnalysis()) as unknown as Record<string, unknown>;
    delete (value.nutritionLabel as Record<string, unknown>).servingsPerContainer;
    expect(validateMealAnalysis(value, "nutrition_label")).toBe(false);
  });

  it("rejects unknown clarification prompt codes", () => {
    const value = mealAnalysis() as unknown as Record<string, unknown>;
    value.clarificationPrompts = [{ code: "salt", question: "How much?" }];
    expect(validateMealAnalysis(value, "meal")).toBe(false);
  });

  it("rejects a non-null nutrition label in meal mode", () => {
    expect(validateMealAnalysis(labelAnalysis(), "meal")).toBe(false);
  });

  it("rejects a missing nutrition label in nutrition-label mode", () => {
    expect(validateMealAnalysis(mealAnalysis(), "nutrition_label")).toBe(false);
  });
});

class FakeVisionModel implements VisionModel {
  readonly requests: AnalyzeRequestV1[] = [];

  constructor(private readonly result: MealAnalysisV1 = mealAnalysis()) {}

  async analyze(request: AnalyzeRequestV1): Promise<MealAnalysisV1> {
    this.requests.push(request);
    return this.result;
  }
}

const testKeyId = Buffer.alloc(32, 0x41).toString("base64");
const authorizedInstallations: InstallationSecurityNamespace = {
  getByName: () => ({
    async issueChallenge() {
      return {
        ok: true,
        value: { challenge: "test-only-challenge", expiresAt: Date.now() + 300_000 },
      };
    },
    async attest() {
      return { ok: true, value: undefined };
    },
    async authorizeAnalyze() {
      return { ok: true, value: undefined };
    },
  }),
};

async function callAnalyze(
  body: unknown,
  options: {
    contentType?: string;
    model?: VisionModel;
    logger?: PrivacySafeLogger;
  } = {},
): Promise<Response> {
  const worker = createTestWorker(
    options.model ?? new FakeVisionModel(),
    authorizedInstallations,
    options.logger,
  );
  return worker.fetch(
    new Request("https://meal-analyzer.test/v1/analyze", {
      method: "POST",
      headers: {
        "content-type": options.contentType ?? "application/json",
        "cf-connecting-ip": "203.0.113.10",
        "x-app-attest-key-id": testKeyId,
        "x-app-attest-assertion": Buffer.from("test-assertion").toString("base64"),
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

async function errorCode(response: Response): Promise<string> {
  const body = (await response.json()) as { error: { code: string } };
  return body.error.code;
}

describe("POST /v1/analyze test harness", () => {
  it.each([
    ["meal", mealAnalysis()],
    ["nutrition_label", labelAnalysis()],
  ] as const)("routes a valid %s request through the injected fake", async (mode, result) => {
    const model = new FakeVisionModel(result);
    const response = await callAnalyze(analyzeRequest({ mode }), { model });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(result);
    expect(model.requests).toEqual([analyzeRequest({ mode })]);
  });

  it("enforces JSON content type", async () => {
    const response = await callAnalyze(analyzeRequest(), { contentType: "text/plain" });
    expect(response.status).toBe(415);
    expect(await errorCode(response)).toBe("INVALID_CONTENT_TYPE");
  });

  it("accepts a JSON content type with charset", async () => {
    const response = await callAnalyze(analyzeRequest(), {
      contentType: "Application/JSON; charset=utf-8",
    });
    expect(response.status).toBe(200);
  });

  it("rejects malformed JSON", async () => {
    const response = await callAnalyze("{not-json");
    expect(response.status).toBe(400);
    expect(await errorCode(response)).toBe("INVALID_JSON");
  });

  it("bounds the encoded request body before parsing", async () => {
    const response = await callAnalyze("x".repeat(MAX_REQUEST_BODY_BYTES + 1));
    expect(response.status).toBe(413);
    expect(await errorCode(response)).toBe("REQUEST_TOO_LARGE");
  });

  it("accepts the maximum JPEG with schema-legal emoji and escaped UTF-8 strings", async () => {
    const payload = analyzeRequest({
      imageBase64: jpegBase64(MAX_DECODED_IMAGE_BYTES),
      hints: "😀".repeat(1_000),
      challenge: "\0".repeat(4_096),
    });
    const encoded = JSON.stringify(payload);
    expect(Buffer.byteLength(encoded, "utf8")).toBeLessThanOrEqual(MAX_REQUEST_BODY_BYTES);

    const response = await callAnalyze(encoded);
    expect(response.status).toBe(200);

    const oneByteOver = JSON.stringify({
      ...payload,
      imageBase64: jpegBase64(MAX_DECODED_IMAGE_BYTES + 1),
    });
    expect(Buffer.byteLength(oneByteOver, "utf8")).toBeLessThanOrEqual(MAX_REQUEST_BODY_BYTES);
    const rejected = await callAnalyze(oneByteOver);
    expect(rejected.status).toBe(413);
    expect(await errorCode(rejected)).toBe("IMAGE_TOO_LARGE");
  });

  it("returns privacy-safe model errors", async () => {
    const secret = "private-image-and-upstream-message";
    const model: VisionModel = {
      async analyze(): Promise<MealAnalysisV1> {
        throw new MealAnalyzerError("MODEL_NETWORK_ERROR", 502, secret);
      },
    };
    const response = await callAnalyze(analyzeRequest({ hints: secret }), { model });
    const serialized = JSON.stringify(await response.json());

    expect(response.status).toBe(502);
    expect(serialized).toContain("MODEL_NETWORK_ERROR");
    expect(serialized).not.toContain(secret);
  });

  it("never logs request bodies, images, hints, model results, or error details", async () => {
    const events: unknown[] = [];
    const secret = "private-hint-private-model-error";
    const logger: PrivacySafeLogger = { error: (event) => events.push(event) };
    const model: VisionModel = {
      async analyze(): Promise<MealAnalysisV1> {
        throw new Error(secret);
      },
    };

    const response = await callAnalyze(
      analyzeRequest({ hints: secret }),
      { model, logger },
    );

    expect(response.status).toBe(500);
    const logged = JSON.stringify(events);
    expect(logged).not.toContain(secret);
    expect(logged).not.toContain("imageBase64");
    expect(logged).not.toContain("hints");
    expect(logged).not.toContain("items");
  });

  it("fails closed in production when assertion headers are absent", async () => {
    const response = await defaultWorker.fetch!(
      new Request("https://meal-analyzer.test/v1/analyze", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cf-connecting-ip": "203.0.113.10",
        },
        body: JSON.stringify(analyzeRequest()),
      }),
      {
        APP_ATTEST_RATE_LIMITER: {
          async limit() {
            return { success: true };
          },
        },
      } as unknown as Env,
    );
    expect(response.status).toBe(401);
    expect(await errorCode(response)).toBe("key_invalid");
  });

  it.each([
    ["GET", "/v1/analyze", 405],
    ["POST", "/unknown", 404],
  ] as const)("returns a safe route error for %s %s", async (method, path, status) => {
    const worker = createTestWorker(new FakeVisionModel(), authorizedInstallations);
    const response = await worker.fetch(
      new Request(`https://meal-analyzer.test${path}`, { method }),
    );
    expect(response.status).toBe(status);
  });
});

export { analyzeRequest, labelAnalysis, mealAnalysis, requestId };
