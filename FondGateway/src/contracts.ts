import { Effect, JSONSchema, Schema } from "effect";

import { decodeStrictBase64 } from "./appAttest.js";
import { FoodLookupFailure, ModelFailure, RequestRejected } from "./errors.js";

export const MAX_DECODED_IMAGE_BYTES = 4 * 1024 * 1024;
export const MAX_BASE64_IMAGE_CHARACTERS =
  Math.ceil(MAX_DECODED_IMAGE_BYTES / 3) * 4;
const MAX_HINT_CODE_UNITS = 2_000;
const MAX_CHALLENGE_CODE_UNITS = 4_096;
const MAX_JSON_BYTES_PER_CODE_UNIT = 6;
const FIXED_REQUEST_JSON_HEADROOM_BYTES = 1_024;
export const MAX_REQUEST_BODY_BYTES =
  MAX_BASE64_IMAGE_CHARACTERS +
  (MAX_HINT_CODE_UNITS + MAX_CHALLENGE_CODE_UNITS) * MAX_JSON_BYTES_PER_CODE_UNIT +
  FIXED_REQUEST_JSON_HEADROOM_BYTES;

export const MAX_ANALYSIS_ITEMS = 64;
export const MAX_CLARIFICATION_PROMPTS = 6;
export const MAX_ITEM_NAME_CODE_UNITS = 120;
export const MAX_UNIT_CODE_UNITS = 32;
export const MAX_CLARIFICATION_QUESTION_CODE_UNITS = 240;

export const MAX_BARCODE_CANDIDATES = 25;
export const MAX_BARCODE_REQUEST_BODY_BYTES = 16 * 1_024;
export const MAX_FOOD_SEARCH_REQUEST_BODY_BYTES = 16 * 1_024;
const MAX_FOOD_NAME_CODE_UNITS = 240;
export const MAX_FOOD_SEARCH_QUERY_CODE_UNITS = 200;
const MAX_SERVING_DESCRIPTION_CODE_UNITS = 160;
const MAX_EXTERNAL_FOOD_ID_CODE_UNITS = 80;
const MAX_NUTRIENT_VALUE = 100_000;
export const MODEL_PROVENANCE_PATTERN =
  /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+@[0-9a-f]{40}#[a-z0-9][a-z0-9._-]{0,31}$/;

const StrictDecodeOptions = { onExcessProperty: "error" } as const;
const ItemName = Schema.String.pipe(
  Schema.minLength(1),
  Schema.maxLength(MAX_ITEM_NAME_CODE_UNITS),
);
const Unit = Schema.String.pipe(
  Schema.minLength(1),
  Schema.maxLength(MAX_UNIT_CODE_UNITS),
);
const ClarificationQuestion = Schema.String.pipe(
  Schema.minLength(1),
  Schema.maxLength(MAX_CLARIFICATION_QUESTION_CODE_UNITS),
);
const FiniteNumber = Schema.Number.pipe(Schema.finite());
const PositiveFiniteNumber = FiniteNumber.pipe(Schema.positive());
const NonnegativeFiniteNumber = FiniteNumber.pipe(Schema.nonNegative());
const NullableNonnegativeFiniteNumber = Schema.NullOr(NonnegativeFiniteNumber);
const BoundedNonnegativeFiniteNumber = NonnegativeFiniteNumber.pipe(
  Schema.lessThanOrEqualTo(MAX_NUTRIENT_VALUE),
);

export const CaptureModeSchema = Schema.Literal("meal", "nutrition_label");
export type CaptureMode = typeof CaptureModeSchema.Type;

export const ConfidenceSchema = Schema.Literal("low", "medium", "high");
export type Confidence = typeof ConfidenceSchema.Type;

export const ClarificationCodeSchema = Schema.Literal(
  "oil",
  "dressing",
  "sauce",
  "beverage",
  "portion",
  "label_field",
);
export type ClarificationCode = typeof ClarificationCodeSchema.Type;

const UUID_PATTERN =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/;
const LowercaseSHA256 = Schema.String.pipe(Schema.pattern(/^[0-9a-f]{64}$/));

export const AnalyzeRequestSchema = Schema.Struct({
  schemaVersion: Schema.Literal(3),
  requestId: Schema.String.pipe(Schema.pattern(UUID_PATTERN)),
  mode: CaptureModeSchema,
  imageBase64: Schema.NullOr(Schema.String.pipe(
    Schema.minLength(1),
    Schema.maxLength(MAX_BASE64_IMAGE_CHARACTERS),
  )),
  mimeType: Schema.NullOr(Schema.Literal("image/jpeg")),
  imageSHA256: Schema.NullOr(LowercaseSHA256),
  hints: Schema.NullOr(Schema.String.pipe(Schema.maxLength(MAX_HINT_CODE_UNITS))),
  challenge: Schema.String.pipe(
    Schema.minLength(1),
    Schema.maxLength(MAX_CHALLENGE_CODE_UNITS),
  ),
});
export type AnalyzeRequest = typeof AnalyzeRequestSchema.Type;

const Barcode = Schema.String.pipe(
  Schema.pattern(/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/),
);

export const BarcodeLookupRequestSchema = Schema.Struct({
  schemaVersion: Schema.Literal(1),
  requestId: Schema.String.pipe(Schema.pattern(UUID_PATTERN)),
  barcode: Barcode,
  challenge: Schema.String.pipe(
    Schema.minLength(1),
    Schema.maxLength(MAX_CHALLENGE_CODE_UNITS),
  ),
});
export type BarcodeLookupRequest = typeof BarcodeLookupRequestSchema.Type;

const FoodSearchQuery = Schema.String.pipe(
  Schema.minLength(1),
  Schema.maxLength(MAX_FOOD_SEARCH_QUERY_CODE_UNITS),
  Schema.pattern(/\S/),
);

export const FoodSearchRequestSchema = Schema.Struct({
  schemaVersion: Schema.Literal(1),
  requestId: Schema.String.pipe(Schema.pattern(UUID_PATTERN)),
  query: FoodSearchQuery,
  challenge: Schema.String.pipe(
    Schema.minLength(1),
    Schema.maxLength(MAX_CHALLENGE_CODE_UNITS),
  ),
});
export type FoodSearchRequest = typeof FoodSearchRequestSchema.Type;

export const FoodProviderSchema = Schema.Literal(
  "open_food_facts",
  "usda_fooddata_central",
);
export type FoodProvider = typeof FoodProviderSchema.Type;

export const NutrientBasisSchema = Schema.Literal(
  "per_serving",
  "per_100_grams",
  "per_100_milliliters",
);
export type NutrientBasis = typeof NutrientBasisSchema.Type;

const ISO8601Instant = Schema.String.pipe(
  Schema.maxLength(32),
  Schema.pattern(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/,
  ),
);

const ProviderAttribution = Schema.String.pipe(
  Schema.minLength(1),
  Schema.maxLength(240),
);
const ProviderLicense = Schema.String.pipe(
  Schema.minLength(1),
  Schema.maxLength(120),
);
const ProviderLicenseURL = Schema.String.pipe(
  Schema.minLength(1),
  Schema.maxLength(500),
  Schema.pattern(/^https:\/\/[^\s]+$/),
);

export const BarcodeCandidateSchema = Schema.Struct({
  name: Schema.String.pipe(
    Schema.minLength(1),
    Schema.maxLength(MAX_FOOD_NAME_CODE_UNITS),
  ),
  calories: BoundedNonnegativeFiniteNumber,
  proteinGrams: Schema.NullOr(BoundedNonnegativeFiniteNumber),
  carbohydrateGrams: Schema.NullOr(BoundedNonnegativeFiniteNumber),
  fatGrams: Schema.NullOr(BoundedNonnegativeFiniteNumber),
  provider: FoodProviderSchema,
  externalFoodID: Schema.String.pipe(
    Schema.minLength(1),
    Schema.maxLength(MAX_EXTERNAL_FOOD_ID_CODE_UNITS),
  ),
  retrievedAt: ISO8601Instant,
  nutrientBasis: NutrientBasisSchema,
  servingMassGrams: Schema.NullOr(
    BoundedNonnegativeFiniteNumber.pipe(Schema.positive()),
  ),
  servingVolumeMilliliters: Schema.NullOr(
    BoundedNonnegativeFiniteNumber.pipe(Schema.positive()),
  ),
  attribution: ProviderAttribution,
  license: ProviderLicense,
  licenseURL: ProviderLicenseURL,
  servingDescription: Schema.String.pipe(
    Schema.minLength(1),
    Schema.maxLength(MAX_SERVING_DESCRIPTION_CODE_UNITS),
  ),
});
export type BarcodeCandidate = typeof BarcodeCandidateSchema.Type;

const BarcodeCandidatesSchema = Schema.Array(BarcodeCandidateSchema).pipe(
  Schema.minItems(1),
  Schema.maxItems(MAX_BARCODE_CANDIDATES),
);

export const BarcodeLookupResponseSchema = Schema.Struct({
  schemaVersion: Schema.Literal(1),
  barcode: Barcode,
  candidates: BarcodeCandidatesSchema,
});
export type BarcodeLookupResponse = typeof BarcodeLookupResponseSchema.Type;

export const FoodSearchResponseSchema = Schema.Struct({
  schemaVersion: Schema.Literal(1),
  query: FoodSearchQuery,
  candidates: BarcodeCandidatesSchema,
});
export type FoodSearchResponse = typeof FoodSearchResponseSchema.Type;

export function normalizeGTIN(value: string): string | null {
  if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(value)) {
    return null;
  }
  let sum = 0;
  for (let index = 0; index < value.length - 1; index += 1) {
    const distanceFromCheckDigit = value.length - 1 - index;
    const digit = Number(value[index]);
    sum += digit * (distanceFromCheckDigit % 2 === 1 ? 3 : 1);
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  return checkDigit === Number(value.at(-1)) ? value.padStart(14, "0") : null;
}

export function decodeBarcodeLookupRequest(
  value: unknown,
): Effect.Effect<BarcodeLookupRequest, RequestRejected> {
  return Schema.decodeUnknown(BarcodeLookupRequestSchema, StrictDecodeOptions)(value).pipe(
    Effect.mapError(() => new RequestRejected("INVALID_BARCODE")),
    Effect.flatMap((request) =>
      normalizeGTIN(request.barcode) === null
        ? Effect.fail(new RequestRejected("INVALID_BARCODE"))
        : Effect.succeed(request),
    ),
  );
}

export function decodeFoodSearchRequest(
  value: unknown,
): Effect.Effect<FoodSearchRequest, RequestRejected> {
  return Schema.decodeUnknown(FoodSearchRequestSchema, StrictDecodeOptions)(value).pipe(
    Effect.mapError(() => new RequestRejected("INVALID_REQUEST")),
  );
}

function hasCoherentNutrientBasis(candidate: BarcodeCandidate): boolean {
  switch (candidate.nutrientBasis) {
    case "per_serving":
      return true;
    case "per_100_grams":
      return candidate.servingMassGrams === 100
        && candidate.servingVolumeMilliliters === null;
    case "per_100_milliliters":
      return candidate.servingMassGrams === null
        && candidate.servingVolumeMilliliters === 100;
  }
}

export function decodeBarcodeLookupResponse(
  value: unknown,
): Effect.Effect<BarcodeLookupResponse, FoodLookupFailure> {
  return Schema.decodeUnknown(BarcodeLookupResponseSchema, StrictDecodeOptions)(value).pipe(
    Effect.mapError(() => new FoodLookupFailure("FOOD_PROVIDER_INVALID_RESPONSE")),
    Effect.flatMap((response) =>
      response.candidates.every(hasCoherentNutrientBasis)
        ? Effect.succeed(response)
        : Effect.fail(new FoodLookupFailure("FOOD_PROVIDER_INVALID_RESPONSE")),
    ),
  );
}

export function decodeFoodSearchResponse(
  value: unknown,
): Effect.Effect<FoodSearchResponse, FoodLookupFailure> {
  return Schema.decodeUnknown(FoodSearchResponseSchema, StrictDecodeOptions)(value).pipe(
    Effect.mapError(() => new FoodLookupFailure("FOOD_PROVIDER_INVALID_RESPONSE")),
    Effect.flatMap((response) =>
      response.candidates.every(hasCoherentNutrientBasis)
        ? Effect.succeed(response)
        : Effect.fail(new FoodLookupFailure("FOOD_PROVIDER_INVALID_RESPONSE")),
    ),
  );
}

export const NutritionSourceKindSchema = Schema.Literal(
  "label_observed",
  "model_estimated",
);
export type NutritionSourceKind = typeof NutritionSourceKindSchema.Type;

export const MealAnalysisItemSchema = Schema.Struct({
  name: ItemName,
  amount: PositiveFiniteNumber,
  unit: Unit,
  calories: NonnegativeFiniteNumber,
  proteinGrams: NullableNonnegativeFiniteNumber,
  carbohydrateGrams: NullableNonnegativeFiniteNumber,
  fatGrams: NullableNonnegativeFiniteNumber,
  confidence: ConfidenceSchema,
  sourceKind: NutritionSourceKindSchema,
});
export type MealAnalysisItem = typeof MealAnalysisItemSchema.Type;

export const NutritionLabelAnalysisSchema = Schema.Struct({
  servingSizeAmount: PositiveFiniteNumber,
  servingSizeUnit: Unit,
  servingsPerContainer: Schema.NullOr(PositiveFiniteNumber),
  caloriesPerServing: NonnegativeFiniteNumber,
  proteinGramsPerServing: NullableNonnegativeFiniteNumber,
  carbohydrateGramsPerServing: NullableNonnegativeFiniteNumber,
  fatGramsPerServing: NullableNonnegativeFiniteNumber,
  confidence: ConfidenceSchema,
});
export type NutritionLabelAnalysis = typeof NutritionLabelAnalysisSchema.Type;

export const CalorieRangeSchema = Schema.Struct({
  lower: NonnegativeFiniteNumber,
  upper: NonnegativeFiniteNumber,
});
export type CalorieRange = typeof CalorieRangeSchema.Type;
export const ClarificationPromptSchema = Schema.Struct({
  code: ClarificationCodeSchema,
  question: ClarificationQuestion,
});
export type ClarificationPrompt = typeof ClarificationPromptSchema.Type;

const ItemsSchema = Schema.Array(MealAnalysisItemSchema).pipe(
  Schema.maxItems(MAX_ANALYSIS_ITEMS),
);
const ClarificationPromptsSchema = Schema.Array(ClarificationPromptSchema).pipe(
  Schema.maxItems(MAX_CLARIFICATION_PROMPTS),
);
const ModelProvenance = Schema.String.pipe(Schema.pattern(MODEL_PROVENANCE_PATTERN));

export const MealAnalysisV3Schema = Schema.Struct({
  schemaVersion: Schema.Literal(3),
  model: ModelProvenance,
  items: ItemsSchema,
  nutritionLabel: Schema.NullOr(NutritionLabelAnalysisSchema),
  calorieRange: CalorieRangeSchema,
  clarificationPrompts: ClarificationPromptsSchema,
});
export type MealAnalysisV3 = typeof MealAnalysisV3Schema.Type;

export const AnalysisCandidateSchema = Schema.Struct({
  items: MealAnalysisV3Schema.fields.items,
  nutritionLabel: MealAnalysisV3Schema.fields.nutritionLabel,
  calorieRange: MealAnalysisV3Schema.fields.calorieRange,
  clarificationPrompts: MealAnalysisV3Schema.fields.clarificationPrompts,
});
export type AnalysisCandidate = typeof AnalysisCandidateSchema.Type;

// vLLM 0.20 guided decoding does not enforce numeric minimums. Keep the
// model-facing amount numeric so ordinary portions remain representable; the
// authoritative decoder below rejects zero, negative, and non-finite values.
const ModelMealAnalysisItemSchema = Schema.Struct({
  ...MealAnalysisItemSchema.fields,
  amount: Schema.Number,
});
const ModelAnalysisCandidateSchema = Schema.Struct({
  items: Schema.Array(ModelMealAnalysisItemSchema).pipe(
    Schema.maxItems(MAX_ANALYSIS_ITEMS),
  ),
  nutritionLabel: MealAnalysisV3Schema.fields.nutritionLabel,
  calorieRange: MealAnalysisV3Schema.fields.calorieRange,
  clarificationPrompts: MealAnalysisV3Schema.fields.clarificationPrompts,
});

export const AnalysisCandidateJSONSchema = JSONSchema.make(
  ModelAnalysisCandidateSchema,
);

function canonicalizeCandidateRange(value: unknown): unknown {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return value;
  }
  const calorieRange = Reflect.get(value, "calorieRange");
  if (
    typeof calorieRange !== "object" ||
    calorieRange === null ||
    Array.isArray(calorieRange)
  ) {
    return value;
  }
  const lower = Reflect.get(calorieRange, "lower");
  const upper = Reflect.get(calorieRange, "upper");
  if (
    typeof lower !== "number" ||
    typeof upper !== "number" ||
    lower <= upper
  ) {
    return value;
  }
  return {
    ...value,
    calorieRange: { ...calorieRange, lower: upper, upper: lower },
  };
}



export function isModelProvenance(value: string): boolean {
  return MODEL_PROVENANCE_PATTERN.test(value);
}

export function decodeAnalyzeRequest(
  value: unknown,
): Effect.Effect<AnalyzeRequest, RequestRejected> {
  if (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    "mimeType" in value &&
    typeof value.mimeType === "string" &&
    value.mimeType !== "image/jpeg"
  ) {
    return Effect.fail(new RequestRejected("UNSUPPORTED_IMAGE_TYPE"));
  }

  return Schema.decodeUnknown(AnalyzeRequestSchema, StrictDecodeOptions)(value).pipe(
    Effect.mapError(() => new RequestRejected("INVALID_REQUEST")),
    Effect.flatMap((request) => {
      if (
        request.imageBase64 === null &&
        request.mimeType === null &&
        request.imageSHA256 === null
      ) {
        return request.mode === "meal" &&
            request.hints !== null &&
            request.hints.trim().length > 0
          ? Effect.succeed(request)
          : Effect.fail(new RequestRejected("INVALID_REQUEST"));
      }
      if (
        request.imageBase64 === null ||
        request.mimeType === null ||
        request.imageSHA256 === null
      ) {
        return Effect.fail(new RequestRejected("INVALID_REQUEST"));
      }

      const padding = request.imageBase64.endsWith("==")
        ? 2
        : request.imageBase64.endsWith("=")
          ? 1
          : 0;
      const decodedLength =
        request.imageBase64.length % 4 === 0
          ? (request.imageBase64.length / 4) * 3 - padding
          : 0;
      if (decodedLength > MAX_DECODED_IMAGE_BYTES) {
        return Effect.fail(new RequestRejected("IMAGE_TOO_LARGE"));
      }
      const image = decodeStrictBase64(
        request.imageBase64,
        MAX_DECODED_IMAGE_BYTES,
      );
      if (
        image === null ||
        image.byteLength < 3 ||
        image[0] !== 0xff ||
        image[1] !== 0xd8 ||
        image[2] !== 0xff
      ) {
        return Effect.fail(new RequestRejected("INVALID_IMAGE"));
      }
      return Effect.succeed(request);
    }),
  );
}


function validateAnalysisSemantics<A extends AnalysisCandidate>(
  analysis: A,
  captureMode: CaptureMode,
): Effect.Effect<A, ModelFailure> {
  if (analysis.calorieRange.lower > analysis.calorieRange.upper) {
    return Effect.fail(new ModelFailure("MODEL_INVALID_RESPONSE"));
  }
  if (
    (captureMode === "meal" && analysis.nutritionLabel !== null) ||
    (captureMode === "nutrition_label" && analysis.nutritionLabel === null)
  ) {
    return Effect.fail(new ModelFailure("MODEL_INVALID_RESPONSE"));
  }
  return Effect.succeed(analysis);
}

export function decodeAnalysisCandidate(
  value: unknown,
  captureMode: CaptureMode,
): Effect.Effect<AnalysisCandidate, ModelFailure> {
  return Schema.decodeUnknown(AnalysisCandidateSchema, StrictDecodeOptions)(
    canonicalizeCandidateRange(value),
  ).pipe(
    Effect.mapError(() => new ModelFailure("MODEL_INVALID_RESPONSE")),
    Effect.flatMap((analysis) => validateAnalysisSemantics(analysis, captureMode)),
  );
}

export function decodeMealAnalysis(
  value: unknown,
  captureMode: CaptureMode,
): Effect.Effect<MealAnalysisV3, ModelFailure> {
  return Schema.decodeUnknown(MealAnalysisV3Schema, StrictDecodeOptions)(value).pipe(
    Effect.mapError(() => new ModelFailure("MODEL_INVALID_RESPONSE")),
    Effect.flatMap((analysis) => validateAnalysisSemantics(analysis, captureMode)),
  );
}

export function assembleMealAnalysis(
  value: unknown,
  provenance: string,
  captureMode: CaptureMode,
): Effect.Effect<MealAnalysisV3, ModelFailure> {
  return decodeAnalysisCandidate(value, captureMode).pipe(
    Effect.flatMap((candidate) =>
      decodeMealAnalysis(
        {
          schemaVersion: 3,
          model: provenance,
          ...candidate,
        },
        captureMode,
      ),
    ),
  );
}
