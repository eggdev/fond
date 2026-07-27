import { Effect, Schema } from "effect";

import {
  MAX_ANALYSIS_ITEMS,
  decodeMealAnalysis,
  isModelProvenance,
  type MealAnalysisV3,
} from "./contracts.js";

const StrictDecodeOptions = { onExcessProperty: "error" } as const;
const FiniteNonnegative = Schema.Number.pipe(
  Schema.finite(),
  Schema.nonNegative(),
);
const FinitePositive = Schema.Number.pipe(Schema.finite(), Schema.positive());
const MAX_NODE_TIMER_MILLISECONDS = 2_147_483_647;
const ExpectationRangeSchema = Schema.Struct({
  minimum: FiniteNonnegative,
  maximum: FiniteNonnegative,
});
const CanaryExpectationsSchema = Schema.Struct({
  schemaVersion: Schema.Literal(1),
  analysisSchemaVersion: Schema.Literal(3),
  expectedModel: Schema.String,
  timeoutMilliseconds: FinitePositive,
  itemCount: ExpectationRangeSchema,
  totals: Schema.Struct({
    calories: ExpectationRangeSchema,
    proteinGrams: ExpectationRangeSchema,
    carbohydrateGrams: ExpectationRangeSchema,
    fatGrams: ExpectationRangeSchema,
  }),
  relevantFoodConcepts: Schema.Array(
    Schema.Array(Schema.String.pipe(Schema.minLength(1))).pipe(Schema.minItems(1)),
  ).pipe(Schema.minItems(1)),
});

export type CanaryExpectations = typeof CanaryExpectationsSchema.Type;

export type CanaryValidationCode =
  | "CANARY_EXPECTATIONS_INVALID"
  | "CANARY_SCHEMA_INVALID"
  | "CANARY_PROVENANCE_MISMATCH"
  | "CANARY_ITEM_COUNT_INVALID"
  | "CANARY_TOTALS_INVALID"
  | "CANARY_FOOD_CONCEPT_MISMATCH"
  | "CANARY_TIMEOUT_INVALID";

export class CanaryValidationError extends Error {
  readonly code: CanaryValidationCode;

  constructor(code: CanaryValidationCode) {
    super(code);
    this.name = "CanaryValidationError";
    this.code = code;
  }
}

export interface CanaryValidationSummary {
  readonly schemaVersion: 3;
  readonly model: string;
  readonly itemCount: number;
  readonly totalCalories: number;
  readonly totalProteinGrams: number;
  readonly totalCarbohydrateGrams: number;
  readonly totalFatGrams: number;
  readonly elapsedMilliseconds: number;
}


export function decodeCanaryExpectations(value: unknown): CanaryExpectations {
  let expectations: CanaryExpectations;
  try {
    expectations = Schema.decodeUnknownSync(
      CanaryExpectationsSchema,
      StrictDecodeOptions,
    )(value);
  } catch {
    throw new CanaryValidationError("CANARY_EXPECTATIONS_INVALID");
  }

  const ranges = [
    expectations.itemCount,
    expectations.totals.calories,
    expectations.totals.proteinGrams,
    expectations.totals.carbohydrateGrams,
    expectations.totals.fatGrams,
  ];
  if (
    !isModelProvenance(expectations.expectedModel) ||
    !Number.isInteger(expectations.timeoutMilliseconds) ||
    expectations.timeoutMilliseconds > MAX_NODE_TIMER_MILLISECONDS ||
    !Number.isInteger(expectations.itemCount.minimum) ||
    !Number.isInteger(expectations.itemCount.maximum) ||
    expectations.itemCount.minimum < 1 ||
    expectations.itemCount.maximum > MAX_ANALYSIS_ITEMS ||
    ranges.some((range) => range.minimum > range.maximum) ||
    expectations.relevantFoodConcepts.some((alternatives) =>
      alternatives.some((concept) => normalizedTokens(concept).length === 0),
    )
  ) {
    throw new CanaryValidationError("CANARY_EXPECTATIONS_INVALID");
  }
  return expectations;
}

function decodeCandidate(value: unknown): MealAnalysisV3 {
  if (
    typeof value !== "object" ||
    value === null ||
    Reflect.get(value, "schemaVersion") !== 3
  ) {
    throw new CanaryValidationError("CANARY_SCHEMA_INVALID");
  }
  try {
    return Effect.runSync(decodeMealAnalysis(value, "meal"));
  } catch {
    throw new CanaryValidationError("CANARY_SCHEMA_INVALID");
  }
}

function normalizedTokens(value: string): readonly string[] {
  return value
    .normalize("NFKD")
    .toLocaleLowerCase("en-US")
    .replaceAll(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function pluralizedConceptToken(token: string): string {
  if (
    token.endsWith("y") &&
    token.length > 1 &&
    !/[aeiou]/.test(token.at(-2) ?? "")
  ) {
    return `${token.slice(0, -1)}ies`;
  }
  if (
    token.endsWith("s") ||
    token.endsWith("x") ||
    token.endsWith("z") ||
    token.endsWith("ch") ||
    token.endsWith("sh")
  ) {
    return `${token}es`;
  }
  return `${token}s`;
}

function matchesConceptToken(actual: string, expected: string): boolean {
  return (
    actual === expected ||
    actual === pluralizedConceptToken(expected) ||
    expected === pluralizedConceptToken(actual)
  );
}

function includesConcept(name: string, concept: string): boolean {
  const nameTokens = normalizedTokens(name);
  const conceptTokens = normalizedTokens(concept);
  if (conceptTokens.length === 0 || conceptTokens.length > nameTokens.length) {
    return false;
  }
  return nameTokens.some((_token, start) =>
    conceptTokens.every((expected, offset) => {
      const actual = nameTokens[start + offset];
      return actual !== undefined && matchesConceptToken(actual, expected);
    }),
  );
}

function isWithin(
  value: number,
  range: { readonly minimum: number; readonly maximum: number },
): boolean {
  return value >= range.minimum && value <= range.maximum;
}

export function validateCanaryAnalysis(
  value: unknown,
  expectations: CanaryExpectations,
  elapsedMilliseconds: number,
): CanaryValidationSummary {
  if (
    !Number.isFinite(elapsedMilliseconds) ||
    elapsedMilliseconds < 0 ||
    elapsedMilliseconds > expectations.timeoutMilliseconds
  ) {
    throw new CanaryValidationError("CANARY_TIMEOUT_INVALID");
  }

  const analysis = decodeCandidate(value);
  if (analysis.model !== expectations.expectedModel) {
    throw new CanaryValidationError("CANARY_PROVENANCE_MISMATCH");
  }
  if (
    analysis.items.length < expectations.itemCount.minimum ||
    analysis.items.length > expectations.itemCount.maximum
  ) {
    throw new CanaryValidationError("CANARY_ITEM_COUNT_INVALID");
  }

  if (
    analysis.items.some(
      (item) =>
        item.proteinGrams === null ||
        item.carbohydrateGrams === null ||
        item.fatGrams === null,
    )
  ) {
    throw new CanaryValidationError("CANARY_TOTALS_INVALID");
  }

  const totals = analysis.items.reduce(
    (sum, item) => ({
      calories: sum.calories + item.calories,
      proteinGrams: sum.proteinGrams + (item.proteinGrams ?? 0),
      carbohydrateGrams:
        sum.carbohydrateGrams + (item.carbohydrateGrams ?? 0),
      fatGrams: sum.fatGrams + (item.fatGrams ?? 0),
    }),
    { calories: 0, proteinGrams: 0, carbohydrateGrams: 0, fatGrams: 0 },
  );
  if (
    !isWithin(totals.calories, expectations.totals.calories) ||
    !isWithin(totals.proteinGrams, expectations.totals.proteinGrams) ||
    !isWithin(
      totals.carbohydrateGrams,
      expectations.totals.carbohydrateGrams,
    ) ||
    !isWithin(totals.fatGrams, expectations.totals.fatGrams)
  ) {
    throw new CanaryValidationError("CANARY_TOTALS_INVALID");
  }

  const relevant = analysis.items.some((item) =>
    expectations.relevantFoodConcepts.some((alternatives) =>
      alternatives.some((concept) => includesConcept(item.name, concept)),
    ),
  );
  if (!relevant) {
    throw new CanaryValidationError("CANARY_FOOD_CONCEPT_MISMATCH");
  }

  return {
    schemaVersion: analysis.schemaVersion,
    model: analysis.model,
    itemCount: analysis.items.length,
    totalCalories: totals.calories,
    totalProteinGrams: totals.proteinGrams,
    totalCarbohydrateGrams: totals.carbohydrateGrams,
    totalFatGrams: totals.fatGrams,
    elapsedMilliseconds,
  };
}
