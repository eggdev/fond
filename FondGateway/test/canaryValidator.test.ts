import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  CanaryValidationError,
  decodeCanaryExpectations,
  validateCanaryAnalysis,
} from "../src/canaryValidator.js";

const expectedModel =
  "nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4@dc5f0b0bfddf8b6e0f5891475be9af05b80126fe#nvfp4";

const manifest = {
  schemaVersion: 1,
  analysisSchemaVersion: 3,
  expectedModel,
  timeoutMilliseconds: 60_000,
  itemCount: { minimum: 1, maximum: 12 },
  totals: {
    calories: { minimum: 100, maximum: 3_000 },
    proteinGrams: { minimum: 5, maximum: 250 },
    carbohydrateGrams: { minimum: 5, maximum: 400 },
    fatGrams: { minimum: 2, maximum: 250 },
  },
  relevantFoodConcepts: [
    ["chicken", "poultry"],
    ["rice", "grain", "quinoa"],
    ["vegetable", "veggie"],
  ],
};

const deployedManifest: unknown = JSON.parse(
  readFileSync(
    new URL("../../deploy/dgx/canary-expectations.json", import.meta.url),
    "utf8",
  ),
);

const candidate = {
  schemaVersion: 3,
  model: expectedModel,
  items: [
    {
      name: "Roasted chicken grain bowl",
      amount: 1,
      unit: "bowl",
      calories: 640,
      proteinGrams: 42,
      carbohydrateGrams: 68,
      fatGrams: 22,
      confidence: "high",
      sourceKind: "model_estimated",
    },
  ],
  nutritionLabel: null,
  calorieRange: { lower: 560, upper: 720 },
  clarificationPrompts: [],
};

function rejectionCode(value: unknown, elapsedMilliseconds = 1_000): string {
  try {
    validateCanaryAnalysis(value, decodeCanaryExpectations(manifest), elapsedMilliseconds);
  } catch (error) {
    expect(error).toBeInstanceOf(CanaryValidationError);
    return (error as CanaryValidationError).code;
  }
  throw new Error("candidate unexpectedly passed");
}

describe("canary expectation manifest", () => {
  it("strictly decodes the non-sensitive expectation contract", () => {
    expect(decodeCanaryExpectations(manifest)).toEqual(manifest);
    expect(() =>
      decodeCanaryExpectations({ ...manifest, rawExpectedResponse: candidate }),
    ).toThrowError("CANARY_EXPECTATIONS_INVALID");
  });

  it("decodes the deployed expectation manifest", () => {
    expect(decodeCanaryExpectations(deployedManifest)).toEqual(deployedManifest);
  });

  it("rejects reversed bounds and empty concept alternatives", () => {
    expect(() =>
      decodeCanaryExpectations({
        ...manifest,
        totals: {
          ...manifest.totals,
          calories: { minimum: 800, maximum: 200 },
        },
      }),
    ).toThrowError("CANARY_EXPECTATIONS_INVALID");
    expect(() =>
      decodeCanaryExpectations({ ...manifest, relevantFoodConcepts: [[]] }),
    ).toThrowError("CANARY_EXPECTATIONS_INVALID");
  });

  it.each([
    { ...manifest, timeoutMilliseconds: 2_147_483_648 },
    { ...manifest, itemCount: { minimum: 65, maximum: 65 } },
    { ...manifest, relevantFoodConcepts: [["---"]] },
  ])("rejects an impossible expectation contract", (invalidManifest) => {
    expect(() => decodeCanaryExpectations(invalidManifest)).toThrowError(
      "CANARY_EXPECTATIONS_INVALID",
    );
  });
});

describe("live canary candidate validation", () => {
  it("accepts a schema-valid, pinned, plausible, relevant candidate", () => {
    expect(
      validateCanaryAnalysis(candidate, decodeCanaryExpectations(manifest), 12_345),
    ).toEqual({
      schemaVersion: 3,
      model: expectedModel,
      itemCount: 1,
      totalCalories: 640,
      totalProteinGrams: 42,
      totalCarbohydrateGrams: 68,
      totalFatGrams: 22,
      elapsedMilliseconds: 12_345,
    });
  });

  it("tolerates approved synonyms, plurals, punctuation, and casing", () => {
    const variation = {
      ...candidate,
      items: [{ ...candidate.items[0], name: "VEGGIES & sauce" }],
    };
    expect(
      validateCanaryAnalysis(variation, decodeCanaryExpectations(manifest), 500)
        .itemCount,
    ).toBe(1);
  });

  it("matches singular candidates against plural manifest concepts", () => {
    const pluralManifest = {
      ...manifest,
      relevantFoodConcepts: [["greens"]],
    };
    const variation = {
      ...candidate,
      items: [{ ...candidate.items[0], name: "Wilted green" }],
    };
    expect(
      validateCanaryAnalysis(
        variation,
        decodeCanaryExpectations(pluralManifest),
        500,
      ).itemCount,
    ).toBe(1);
  });

  it.each([
    ["wrong schema", { ...candidate, schemaVersion: 2 }, "CANARY_SCHEMA_INVALID"],
    [
      "wrong provenance",
      {
        ...candidate,
        model:
          "nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4@1111111111111111111111111111111111111111#nvfp4",
      },
      "CANARY_PROVENANCE_MISMATCH",
    ],
    ["empty items", { ...candidate, items: [] }, "CANARY_ITEM_COUNT_INVALID"],
    [
      "unordered calorie range",
      { ...candidate, calorieRange: { lower: 900, upper: 100 } },
      "CANARY_SCHEMA_INVALID",
    ],
    [
      "negative nutrition",
      {
        ...candidate,
        items: [{ ...candidate.items[0], proteinGrams: -1 }],
      },
      "CANARY_SCHEMA_INVALID",
    ],
    [
      "non-finite nutrition",
      {
        ...candidate,
        items: [{ ...candidate.items[0], calories: Number.NaN }],
      },
      "CANARY_SCHEMA_INVALID",
    ],
    [
      "implausible totals",
      {
        ...candidate,
        items: [{ ...candidate.items[0], calories: 20 }],
      },
      "CANARY_TOTALS_INVALID",
    ],
    [
      "unrelated foods",
      {
        ...candidate,
        items: [{ ...candidate.items[0], name: "Chocolate ice cream" }],
      },
      "CANARY_FOOD_CONCEPT_MISMATCH",
    ],
  ])("rejects %s", (_label, value, code) => {
    expect(rejectionCode(value)).toBe(code);
  });

  it.each(["proteinGrams", "carbohydrateGrams", "fatGrams"] as const)(
    "rejects missing %s",
    (nutrient) => {
      expect(
        rejectionCode({
          ...candidate,
          items: [{ ...candidate.items[0], [nutrient]: null }],
        }),
      ).toBe("CANARY_TOTALS_INVALID");
    },
  );

  it("enforces a bounded non-empty item count", () => {
    const item = candidate.items[0];
    expect(
      rejectionCode({ ...candidate, items: Array.from({ length: 13 }, () => item) }),
    ).toBe("CANARY_ITEM_COUNT_INVALID");
  });

  it.each([Number.NaN, -1, 60_001])(
    "rejects invalid elapsed time %s",
    (elapsedMilliseconds) => {
      expect(rejectionCode(candidate, elapsedMilliseconds)).toBe(
        "CANARY_TIMEOUT_INVALID",
      );
    },
  );

  it("never includes raw candidate data in a rejection", () => {
    const secret = "RAW-CANARY-RESPONSE-MUST-NOT-LEAK";
    const value = {
      ...candidate,
      items: [{ ...candidate.items[0], name: secret, calories: -1 }],
    };
    try {
      validateCanaryAnalysis(value, decodeCanaryExpectations(manifest), 1_000);
      throw new Error("candidate unexpectedly passed");
    } catch (error) {
      expect(String(error)).not.toContain(secret);
      expect(JSON.stringify(error)).not.toContain(secret);
    }
  });
});
