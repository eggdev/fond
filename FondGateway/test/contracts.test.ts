import { Buffer } from "node:buffer";
import { Effect, Exit } from "effect";
import { describe, expect, it } from "vitest";

import {
  AnalysisCandidateJSONSchema,
  MAX_ANALYSIS_ITEMS,
  MAX_CLARIFICATION_PROMPTS,
  MAX_DECODED_IMAGE_BYTES,
  MAX_FOOD_SEARCH_QUERY_CODE_UNITS,
  MODEL_PROVENANCE_PATTERN,
  assembleMealAnalysis,
  decodeAnalysisCandidate,
  decodeAnalyzeRequest,
  decodeMealAnalysis,
  decodeBarcodeLookupRequest,
  decodeBarcodeLookupResponse,
  decodeFoodSearchRequest,
  decodeFoodSearchResponse,
  normalizeGTIN,
  isModelProvenance,
  type AnalysisCandidate,
  type AnalyzeRequest,
  type CaptureMode,
} from "../src/contracts.js";
import {
  AuthorizationRejected,
  ModelFailure,
  RequestRejected,
  SecurityStateError,
  StartupError,
} from "../src/errors.js";

const provenance =
  "nvidia/Gemma-4-31B-IT-NVFP4@0123456789abcdef0123456789abcdef01234567#nvfp4";
const requestId = "123e4567-e89b-42d3-a456-426614174000";

function ownProperty(value: unknown, key: string): unknown {
  if (
    typeof value !== "object" ||
    value === null ||
    !Object.hasOwn(value, key)
  ) {
    throw new Error(`missing JSON Schema property: ${key}`);
  }
  return Reflect.get(value, key);
}
const MAX_ITEM_NAME_CODE_UNITS = 120;
const MAX_UNIT_CODE_UNITS = 32;
const MAX_CLARIFICATION_QUESTION_CODE_UNITS = 240;

const candidate = (): AnalysisCandidate => ({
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
      sourceKind: "model_estimated",
    },
  ],
  nutritionLabel: null,
  calorieRange: { lower: 380, upper: 470 },
  clarificationPrompts: [
    { code: "dressing", question: "How much dressing was used?" },
  ],
});

const labelCandidate = (): AnalysisCandidate => ({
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

function jpegBase64(byteLength: number): string {
  const bytes = Buffer.alloc(byteLength);
  bytes.set([0xff, 0xd8, 0xff]);
  return bytes.toString("base64");
}

function analyzeRequest(
  overrides: Partial<Record<keyof AnalyzeRequest, unknown>> = {},
): Record<string, unknown> {
  return {
    schemaVersion: 3,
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

async function requestFailure(value: unknown) {
  return Effect.runPromise(Effect.flip(decodeAnalyzeRequest(value)));
}

async function candidateFailure(value: unknown, mode: CaptureMode = "meal") {
  return Effect.runPromise(Effect.flip(decodeAnalysisCandidate(value, mode)));
}

describe("AnalyzeRequest", () => {
  it.each([
    ["meal", null],
    ["nutrition_label", "front label is blurry"],
  ] as const)("strictly decodes a valid %s request", async (mode, hints) => {
    await expect(
      Effect.runPromise(decodeAnalyzeRequest(analyzeRequest({ mode, hints }))),
    ).resolves.toEqual(analyzeRequest({ mode, hints }));
  });

  it.each([
    ["schema version", { schemaVersion: 1 }, "INVALID_REQUEST"],
    ["unknown mode", { mode: "receipt" }, "INVALID_REQUEST"],
    ["non-UUID request ID", { requestId: "not-a-uuid" }, "INVALID_REQUEST"],
    ["uppercase digest", { imageSHA256: "A".repeat(64) }, "INVALID_REQUEST"],
    ["short digest", { imageSHA256: "0".repeat(63) }, "INVALID_REQUEST"],
    ["unsupported MIME", { mimeType: "image/png" }, "UNSUPPORTED_IMAGE_TYPE"],
    ["malformed base64", { imageBase64: "not base64!?" }, "INVALID_IMAGE"],
    [
      "non-JPEG bytes",
      { imageBase64: Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString("base64") },
      "INVALID_IMAGE",
    ],
    [
      "truncated JPEG prefix",
      { imageBase64: Buffer.from([0xff, 0xd8]).toString("base64") },
      "INVALID_IMAGE",
    ],
  ] as const)("rejects %s with a stable code", async (_name, overrides, code) => {
    await expect(requestFailure(analyzeRequest(overrides))).resolves.toMatchObject({
      _tag: "RequestRejected",
      code,
    });
  });

  it("strictly decodes a text-only meal description", async () => {
    const textRequest = analyzeRequest({
      imageBase64: null,
      mimeType: null,
      imageSHA256: null,
      hints: "Lunch: turkey sandwich, apple, and sparkling water",
    });

    await expect(
      Effect.runPromise(decodeAnalyzeRequest(textRequest)),
    ).resolves.toEqual(textRequest);
  });

  it.each([
    ["missing description", null],
    ["blank description", "  \n  "],
  ] as const)("rejects text-only input with %s", async (_name, hints) => {
    await expect(requestFailure(analyzeRequest({
      imageBase64: null,
      mimeType: null,
      imageSHA256: null,
      hints,
    }))).resolves.toMatchObject({ code: "INVALID_REQUEST" });
  });

  it("keeps nutrition-label analysis image-only", async () => {
    await expect(requestFailure(analyzeRequest({
      mode: "nutrition_label",
      imageBase64: null,
      mimeType: null,
      imageSHA256: null,
      hints: "Calories 120",
    }))).resolves.toMatchObject({ code: "INVALID_REQUEST" });
  });

  it("rejects partially populated image fields", async () => {
    await expect(requestFailure(analyzeRequest({
      imageBase64: null,
    }))).resolves.toMatchObject({ code: "INVALID_REQUEST" });
  });

  it("requires nullable fields and rejects every excess property", async () => {
    const missingHints = analyzeRequest();
    delete missingHints.hints;

    await expect(requestFailure(missingHints)).resolves.toMatchObject({
      code: "INVALID_REQUEST",
    });
    await expect(
      requestFailure({ ...analyzeRequest(), privatePayload: true }),
    ).resolves.toMatchObject({ code: "INVALID_REQUEST" });
  });

  it("enforces hint and challenge maxima by UTF-16 code unit", async () => {
    const emojiHints = "😀".repeat(1_000);
    const challenge = "界".repeat(4_096);

    await expect(
      Effect.runPromise(decodeAnalyzeRequest(analyzeRequest({ hints: emojiHints, challenge }))),
    ).resolves.toBeDefined();
    await expect(
      requestFailure(analyzeRequest({ hints: `${emojiHints}a` })),
    ).resolves.toMatchObject({ code: "INVALID_REQUEST" });
    await expect(
      requestFailure(analyzeRequest({ challenge: `${challenge}a` })),
    ).resolves.toMatchObject({ code: "INVALID_REQUEST" });
  });

  it("enforces the decoded four-megabyte image boundary", async () => {
    const boundary = jpegBase64(MAX_DECODED_IMAGE_BYTES);
    await expect(
      Effect.runPromise(decodeAnalyzeRequest(analyzeRequest({ imageBase64: boundary }))),
    ).resolves.toMatchObject({ imageBase64: boundary });
    await expect(
      requestFailure(
        analyzeRequest({ imageBase64: jpegBase64(MAX_DECODED_IMAGE_BYTES + 1) }),
      ),
    ).resolves.toMatchObject({ code: "IMAGE_TOO_LARGE" });
  });

  it("rejects an encoded image beyond the schema allocation bound", async () => {
    await expect(
      requestFailure(
        analyzeRequest({
          imageBase64: jpegBase64(MAX_DECODED_IMAGE_BYTES + 3),
        }),
      ),
    ).resolves.toMatchObject({ code: "INVALID_REQUEST" });
  });
});

describe("Barcode lookup contracts", () => {
  const request = {
    schemaVersion: 1 as const,
    requestId,
    barcode: "3017620422003",
    challenge: "test-only-challenge",
  };
  const response = {
    schemaVersion: 1 as const,
    barcode: "3017620422003",
    candidates: [{
      name: "Hazelnut spread",
      calories: 200,
      proteinGrams: 2,
      carbohydrateGrams: 22,
      fatGrams: null,
      provider: "open_food_facts",
      externalFoodID: "3017620422003",
      retrievedAt: "2026-07-24T12:00:00.000Z",
      nutrientBasis: "per_serving",
      servingMassGrams: 37,
      servingDescription: "2 tbsp (37 g)",
      servingVolumeMilliliters: null,
      attribution: "Open Food Facts contributors",
      license: "Open Database License (ODbL) v1.0",
      licenseURL: "https://opendatacommons.org/licenses/odbl/1-0/",
    }],
  };

  it.each([
    ["96385074", "00000096385074"],
    ["036000291452", "00036000291452"],
    ["3017620422003", "03017620422003"],
    ["10012345000017", "10012345000017"],
  ])("validates and normalizes GTIN %s", (barcode, normalized) => {
    expect(normalizeGTIN(barcode)).toBe(normalized);
  });

  it("strictly decodes the bounded request and response", async () => {
    await expect(
      Effect.runPromise(decodeBarcodeLookupRequest(request)),
    ).resolves.toEqual(request);
    await expect(
      Effect.runPromise(decodeBarcodeLookupResponse(response)),
    ).resolves.toEqual(response);
  });

  it.each([
    ["wrong checksum", { ...request, barcode: "3017620422004" }],
    ["unsupported length", { ...request, barcode: "1234567890" }],
    ["non-digits", { ...request, barcode: "301762042200X" }],
    ["excess property", { ...request, userID: "private" }],
    ["wrong schema", { ...request, schemaVersion: 3 }],
  ])("rejects %s before provider resolution", async (_name, value) => {
    await expect(
      Effect.runPromise(Effect.flip(decodeBarcodeLookupRequest(value))),
    ).resolves.toMatchObject({ code: "INVALID_BARCODE", status: 400 });
  });

  it.each([
    ["empty candidates", { ...response, candidates: [] }],
    ["negative calories", {
      ...response,
      candidates: [{ ...response.candidates[0], calories: -1 }],
    }],
    ["invalid provider", {
      ...response,
      candidates: [{ ...response.candidates[0], provider: "other" }],
    }],
    ["missing serving provenance", {
      ...response,
      candidates: [{ ...response.candidates[0], servingDescription: "" }],
    }],
    ["excess candidate field", {
      ...response,
      candidates: [{ ...response.candidates[0], sourceBody: "private" }],
    }],
  ])("rejects %s in provider output", async (_name, value) => {
    await expect(
      Effect.runPromise(Effect.flip(decodeBarcodeLookupResponse(value))),
    ).resolves.toMatchObject({ code: "FOOD_PROVIDER_INVALID_RESPONSE" });
  });
});

describe("Food search contracts", () => {
  const request = {
    schemaVersion: 1 as const,
    requestId,
    query: "chicken thigh",
    challenge: "test-only-challenge",
  };
  const candidate = {
    name: "Chicken, thigh, cooked, roasted",
    calories: 209,
    proteinGrams: 26,
    carbohydrateGrams: 0,
    fatGrams: 10.9,
    provider: "usda_fooddata_central",
    externalFoodID: "171477",
    retrievedAt: "2026-07-24T12:00:00.000Z",
    nutrientBasis: "per_100_grams",
    servingMassGrams: 100,
    servingDescription: "100 g",
    servingVolumeMilliliters: null,
    attribution: "U.S. Department of Agriculture, Agricultural Research Service",
    license: "CC0 1.0 Universal",
    licenseURL: "https://creativecommons.org/publicdomain/zero/1.0/",
  };
  const response = {
    schemaVersion: 1 as const,
    query: "chicken thigh",
    candidates: [candidate],
  };

  it("strictly decodes the bounded request and response", async () => {
    await expect(
      Effect.runPromise(decodeFoodSearchRequest(request)),
    ).resolves.toEqual(request);
    await expect(
      Effect.runPromise(decodeFoodSearchResponse(response)),
    ).resolves.toEqual(response);
    await expect(
      Effect.runPromise(decodeFoodSearchRequest({
        ...request,
        query: "q".repeat(MAX_FOOD_SEARCH_QUERY_CODE_UNITS),
      })),
    ).resolves.toMatchObject({ query: "q".repeat(MAX_FOOD_SEARCH_QUERY_CODE_UNITS) });
  });

  it("accepts the identical candidate under both food response schemas", async () => {
    await expect(
      Effect.runPromise(decodeBarcodeLookupResponse({
        schemaVersion: 1,
        barcode: "3017620422003",
        candidates: [candidate],
      })),
    ).resolves.toMatchObject({ candidates: [candidate] });

    const drifted = { ...candidate, servingSizeText: "100 g" };
    await expect(
      Effect.runPromise(Effect.flip(decodeFoodSearchResponse({
        ...response,
        candidates: [drifted],
      }))),
    ).resolves.toMatchObject({ code: "FOOD_PROVIDER_INVALID_RESPONSE" });
    await expect(
      Effect.runPromise(Effect.flip(decodeBarcodeLookupResponse({
        schemaVersion: 1,
        barcode: "3017620422003",
        candidates: [drifted],
      }))),
    ).resolves.toMatchObject({ code: "FOOD_PROVIDER_INVALID_RESPONSE" });
  });

  it.each([
    ["a blank query", { ...request, query: "   " }],
    ["an empty query", { ...request, query: "" }],
    [
      "an overlong query",
      { ...request, query: "q".repeat(MAX_FOOD_SEARCH_QUERY_CODE_UNITS + 1) },
    ],
    ["a missing challenge", { schemaVersion: 1, requestId, query: "beans" }],
    ["a malformed request id", { ...request, requestId: "not-a-uuid" }],
    ["excess property", { ...request, userID: "private" }],
    ["wrong schema", { ...request, schemaVersion: 2 }],
    ["a barcode-shaped request", {
      schemaVersion: 1,
      requestId,
      barcode: "3017620422003",
      challenge: "test-only-challenge",
    }],
  ])("rejects %s before provider search", async (_name, value) => {
    await expect(
      Effect.runPromise(Effect.flip(decodeFoodSearchRequest(value))),
    ).resolves.toMatchObject({ code: "INVALID_REQUEST", status: 400 });
  });

  it.each([
    ["empty candidates", { ...response, candidates: [] }],
    ["a blank echoed query", { ...response, query: " " }],
    ["an incoherent per-100-gram basis", {
      ...response,
      candidates: [{ ...candidate, servingMassGrams: 37 }],
    }],
    ["a negative macro", {
      ...response,
      candidates: [{ ...candidate, proteinGrams: -1 }],
    }],
  ])("rejects %s in provider output", async (_name, value) => {
    await expect(
      Effect.runPromise(Effect.flip(decodeFoodSearchResponse(value))),
    ).resolves.toMatchObject({ code: "FOOD_PROVIDER_INVALID_RESPONSE" });
  });
});

describe("AnalysisCandidate", () => {
  it("keeps authoritative envelope fields out of the candidate schema", async () => {
    const program = Effect.gen(function* () {
      yield* decodeAnalysisCandidate(candidate(), "meal");
      const schemaVersionExit = yield* Effect.exit(
        decodeAnalysisCandidate({ ...candidate(), schemaVersion: 3 }, "meal"),
      );
      const modelExit = yield* Effect.exit(
        decodeAnalysisCandidate({ ...candidate(), model: provenance }, "meal"),
      );
      expect(Exit.isFailure(schemaVersionExit)).toBe(true);
      expect(Exit.isFailure(modelExit)).toBe(true);
    });
    await Effect.runPromise(program);
  });

  it("exports strict JSON Schema without authoritative fields", () => {
    expect(AnalysisCandidateJSONSchema).toMatchObject({
      type: "object",
      additionalProperties: false,
      required: ["items", "nutritionLabel", "calorieRange", "clarificationPrompts"],
    });
    const properties = ownProperty(AnalysisCandidateJSONSchema, "properties");
    expect(properties).not.toHaveProperty("schemaVersion");
    expect(properties).not.toHaveProperty("model");
    const items = ownProperty(properties, "items");
    const itemSchema = ownProperty(items, "items");
    const itemProperties = ownProperty(itemSchema, "properties");
    expect(ownProperty(itemProperties, "amount")).toEqual({ type: "number" });
    expect(itemSchema).toMatchObject({
      required: expect.arrayContaining(["sourceKind"]),
    });
  });

  it.each([
    ["meal", candidate()],
    ["nutrition_label", labelCandidate()],
  ] as const)("strictly decodes a valid %s candidate", async (mode, value) => {
    await expect(
      Effect.runPromise(decodeAnalysisCandidate(value, mode)),
    ).resolves.toEqual(value);
  });

  it.each([
    ["missing", undefined],
    ["invalid", "catalog_or_label"],
  ] as const)("rejects %s item sourceKind", async (_name, sourceKind) => {
    const value = candidate();
    const item = { ...value.items[0] } as Record<string, unknown>;
    if (sourceKind === undefined) {
      delete item.sourceKind;
    } else {
      item.sourceKind = sourceKind;
    }
    await expect(
      Effect.runPromise(Effect.flip(decodeAnalysisCandidate({
        ...value,
        items: [item],
      }, "meal"))),
    ).resolves.toMatchObject({ code: "MODEL_INVALID_RESPONSE" });
  });

  it.each([
    ["candidate", (): unknown => ({ ...candidate(), extra: true }), "meal"],
    [
      "item",
      (): unknown => {
        const value = candidate();
        Object.assign(value.items[0]!, { extra: true });
        return value;
      },
      "meal",
    ],
    [
      "nutrition label",
      (): unknown => {
        const value = labelCandidate();
        Object.assign(value.nutritionLabel!, { extra: true });
        return value;
      },
      "nutrition_label",
    ],
    [
      "calorie range",
      (): unknown => {
        const value = candidate();
        Object.assign(value.calorieRange, { extra: true });
        return value;
      },
      "meal",
    ],
    [
      "clarification prompt",
      (): unknown => {
        const value = candidate();
        Object.assign(value.clarificationPrompts[0]!, { extra: true });
        return value;
      },
      "meal",
    ],
  ] as const)("rejects excess properties on the %s", async (_name, makeValue, mode) => {
    await expect(candidateFailure(makeValue(), mode as CaptureMode)).resolves.toMatchObject({
      code: "MODEL_INVALID_RESPONSE",
    });
  });

  it("canonicalizes inverted calorie-range endpoints", async () => {
    const value = candidate();
    Object.assign(value.calorieRange, { lower: 500, upper: 400 });

    await expect(
      Effect.runPromise(decodeAnalysisCandidate(value, "meal")),
    ).resolves.toMatchObject({
      calorieRange: { lower: 400, upper: 500 },
    });
  });

  it.each([
    ["zero amount", (value: AnalysisCandidate) => Object.assign(value.items[0]!, { amount: 0 })],
    [
      "negative calories",
      (value: AnalysisCandidate) => Object.assign(value.items[0]!, { calories: -1 }),
    ],
    [
      "non-finite calories",
      (value: AnalysisCandidate) => Object.assign(value.items[0]!, { calories: Infinity }),
    ],
    [
      "negative macro",
      (value: AnalysisCandidate) => Object.assign(value.items[0]!, { proteinGrams: -1 }),
    ],
    [
      "empty item name",
      (value: AnalysisCandidate) => Object.assign(value.items[0]!, { name: "" }),
    ],
    [
      "empty item unit",
      (value: AnalysisCandidate) => Object.assign(value.items[0]!, { unit: "" }),
    ],
    [
      "invalid confidence",
      (value: AnalysisCandidate) =>
        Object.assign(value.items[0]!, { confidence: "certain" }),
    ],
    [
      "negative range",
      (value: AnalysisCandidate) => Object.assign(value.calorieRange, { lower: -1 }),
    ],
    [
      "unknown prompt code",
      (value: AnalysisCandidate) =>
        Object.assign(value, {
          clarificationPrompts: [{ code: "salt", question: "How much?" }],
        }),
    ],
    [
      "empty prompt",
      (value: AnalysisCandidate) =>
        Object.assign(value, {
          clarificationPrompts: [{ code: "oil", question: "" }],
        }),
    ],
  ])("rejects %s", async (_name, mutate) => {
    const value = candidate();
    mutate(value);
    await expect(candidateFailure(value)).resolves.toMatchObject({
      code: "MODEL_INVALID_RESPONSE",
    });
  });

  it("requires all nullable macro and nutrition-label fields", async () => {
    const meal = structuredClone(candidate()) as unknown as Record<string, unknown>;
    delete (meal.items as Array<Record<string, unknown>>)[0]!.proteinGrams;
    const label = structuredClone(labelCandidate()) as unknown as Record<string, unknown>;
    delete (label.nutritionLabel as Record<string, unknown>).servingsPerContainer;

    await expect(candidateFailure(meal)).resolves.toMatchObject({
      code: "MODEL_INVALID_RESPONSE",
    });
    await expect(candidateFailure(label, "nutrition_label")).resolves.toMatchObject({
      code: "MODEL_INVALID_RESPONSE",
    });
  });

  it("enforces mode-specific nutrition-label presence", async () => {
    await expect(candidateFailure(labelCandidate(), "meal")).resolves.toMatchObject({
      code: "MODEL_INVALID_RESPONSE",
    });
    await expect(candidateFailure(candidate(), "nutrition_label")).resolves.toMatchObject({
      code: "MODEL_INVALID_RESPONSE",
    });
  });

  it("bounds model-authored collections", async () => {
    const tooManyItems = {
      ...candidate(),
      items: Array.from(
        { length: MAX_ANALYSIS_ITEMS + 1 },
        () => candidate().items[0]!,
      ),
    };
    const tooManyPrompts = {
      ...candidate(),
      clarificationPrompts: Array.from(
        { length: MAX_CLARIFICATION_PROMPTS + 1 },
        () => ({ code: "portion" as const, question: "What portion?" }),
      ),
    };

    await expect(candidateFailure(tooManyItems)).resolves.toMatchObject({
      code: "MODEL_INVALID_RESPONSE",
    });
    await expect(candidateFailure(tooManyPrompts)).resolves.toMatchObject({
      code: "MODEL_INVALID_RESPONSE",
    });
  });

  it("accepts model-authored strings at their domain boundaries", async () => {
    const meal = candidate();
    Object.assign(meal.items[0]!, {
      name: "n".repeat(MAX_ITEM_NAME_CODE_UNITS),
      unit: "u".repeat(MAX_UNIT_CODE_UNITS),
    });
    Object.assign(meal.clarificationPrompts[0]!, {
      question: "q".repeat(MAX_CLARIFICATION_QUESTION_CODE_UNITS),
    });
    const label = labelCandidate();
    Object.assign(label.nutritionLabel!, {
      servingSizeUnit: "u".repeat(MAX_UNIT_CODE_UNITS),
    });

    await expect(
      Effect.runPromise(decodeAnalysisCandidate(meal, "meal")),
    ).resolves.toEqual(meal);
    await expect(
      Effect.runPromise(decodeAnalysisCandidate(label, "nutrition_label")),
    ).resolves.toEqual(label);
  });

  it.each([
    [
      "item name",
      () => {
        const value = candidate();
        Object.assign(value.items[0]!, {
          name: "n".repeat(MAX_ITEM_NAME_CODE_UNITS + 1),
        });
        return value;
      },
      "meal",
    ],
    [
      "item unit",
      () => {
        const value = candidate();
        Object.assign(value.items[0]!, {
          unit: "u".repeat(MAX_UNIT_CODE_UNITS + 1),
        });
        return value;
      },
      "meal",
    ],
    [
      "nutrition-label serving unit",
      () => {
        const value = labelCandidate();
        Object.assign(value.nutritionLabel!, {
          servingSizeUnit: "u".repeat(MAX_UNIT_CODE_UNITS + 1),
        });
        return value;
      },
      "nutrition_label",
    ],
    [
      "clarification question",
      () => {
        const value = candidate();
        Object.assign(value.clarificationPrompts[0]!, {
          question: "q".repeat(MAX_CLARIFICATION_QUESTION_CODE_UNITS + 1),
        });
        return value;
      },
      "meal",
    ],
  ] as const)("rejects an overlong %s", async (_name, makeValue, mode) => {
    await expect(candidateFailure(makeValue(), mode)).resolves.toMatchObject({
      code: "MODEL_INVALID_RESPONSE",
    });
  });
});


describe("MealAnalysisV3 authoritative envelope", () => {
  it("assembles and strictly decodes MealAnalysisV3", async () => {
    await Effect.runPromise(
      Effect.gen(function* () {
        const result = yield* assembleMealAnalysis(candidate(), provenance, "meal");
        expect(result).toMatchObject({ schemaVersion: 3, model: provenance });
        yield* decodeMealAnalysis(result, "meal");
      }),
    );
  });

  it("rejects excess and mode-mismatched envelopes", async () => {
    const result = await Effect.runPromise(
      assembleMealAnalysis(candidate(), provenance, "meal"),
    );
    await expect(
      Effect.runPromise(Effect.flip(decodeMealAnalysis({ ...result, extra: true }, "meal"))),
    ).resolves.toMatchObject({ code: "MODEL_INVALID_RESPONSE" });
    await expect(
      Effect.runPromise(Effect.flip(decodeMealAnalysis(result, "nutrition_label"))),
    ).resolves.toMatchObject({ code: "MODEL_INVALID_RESPONSE" });
  });

  it("rejects invalid provenance during assembly", async () => {
    await expect(
      Effect.runPromise(Effect.flip(assembleMealAnalysis(candidate(), "gpt-4.1-mini", "meal"))),
    ).resolves.toMatchObject({ code: "MODEL_INVALID_RESPONSE" });
  });
});

describe("model provenance", () => {
  it("accepts only an immutable lower-case deployment provenance", () => {
    expect(isModelProvenance(provenance)).toBe(true);
    expect(MODEL_PROVENANCE_PATTERN.test(provenance)).toBe(true);
  });

  it.each([
    "gpt-4.1-mini",
    "nvidia/model@main#nvfp4",
    `nvidia/model@${"a".repeat(40)}#NVFP4`,
    `${"a".repeat(193)}`,
  ])("rejects malformed provenance %s", (model) => {
    expect(isModelProvenance(model)).toBe(false);
  });
});

describe("privacy-safe tagged failures", () => {
  it("uses fixed HTTP mappings for every failure domain", () => {
    expect(new RequestRejected("INVALID_CONTENT_TYPE")).toMatchObject({
      _tag: "RequestRejected",
      status: 415,
    });
    expect(new AuthorizationRejected("rate_limited")).toMatchObject({
      _tag: "AuthorizationRejected",
      status: 429,
    });
    expect(new SecurityStateError("SECURITY_TRANSACTION_FAILED")).toMatchObject({
      _tag: "SecurityStateError",
      status: 500,
    });
    expect(new ModelFailure("MODEL_UNAVAILABLE")).toMatchObject({
      _tag: "ModelFailure",
      status: 503,
    });
    expect(new StartupError("INVALID_CONFIGURATION")).toMatchObject({
      _tag: "StartupError",
      status: 500,
    });
  });

  it("contains no arbitrary error material", () => {
    const failure = new ModelFailure("MODEL_INVALID_RESPONSE");
    expect(failure).not.toHaveProperty("cause");
    expect(failure).not.toHaveProperty("originalError");
    expect(failure).not.toHaveProperty("headers");
    expect(failure).not.toHaveProperty("request");
    expect(failure).not.toHaveProperty("response");
    expect(failure).not.toHaveProperty("body");
    expect(failure).not.toHaveProperty("message");
    expect(failure).not.toHaveProperty("stack");
    expect(JSON.stringify(failure)).toBe(
      '{"code":"MODEL_INVALID_RESPONSE","status":502,"_tag":"ModelFailure"}',
    );
  });
});
