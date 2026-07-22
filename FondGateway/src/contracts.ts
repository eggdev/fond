import { Effect, JSONSchema, Schema } from "effect";

import { decodeStrictBase64 } from "./appAttest.js";
import { ModelFailure, RequestRejected } from "./errors.js";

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

export const AnalyzeRequestV1Schema = Schema.Struct({
  schemaVersion: Schema.Literal(1),
  requestId: Schema.String.pipe(Schema.pattern(UUID_PATTERN)),
  mode: CaptureModeSchema,
  imageBase64: Schema.String.pipe(
    Schema.minLength(1),
    Schema.maxLength(MAX_BASE64_IMAGE_CHARACTERS),
  ),
  mimeType: Schema.Literal("image/jpeg"),
  imageSHA256: LowercaseSHA256,
  hints: Schema.NullOr(Schema.String.pipe(Schema.maxLength(MAX_HINT_CODE_UNITS))),
  challenge: Schema.String.pipe(
    Schema.minLength(1),
    Schema.maxLength(MAX_CHALLENGE_CODE_UNITS),
  ),
});
export type AnalyzeRequestV1 = typeof AnalyzeRequestV1Schema.Type;

export const MealAnalysisItemSchema = Schema.Struct({
  name: ItemName,
  amount: PositiveFiniteNumber,
  unit: Unit,
  calories: NonnegativeFiniteNumber,
  proteinGrams: NullableNonnegativeFiniteNumber,
  carbohydrateGrams: NullableNonnegativeFiniteNumber,
  fatGrams: NullableNonnegativeFiniteNumber,
  confidence: ConfidenceSchema,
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

export const MealAnalysisV2Schema = Schema.Struct({
  schemaVersion: Schema.Literal(2),
  model: ModelProvenance,
  items: ItemsSchema,
  nutritionLabel: Schema.NullOr(NutritionLabelAnalysisSchema),
  calorieRange: CalorieRangeSchema,
  clarificationPrompts: ClarificationPromptsSchema,
});
export type MealAnalysisV2 = typeof MealAnalysisV2Schema.Type;

export const AnalysisCandidateSchema = Schema.Struct({
  items: MealAnalysisV2Schema.fields.items,
  nutritionLabel: MealAnalysisV2Schema.fields.nutritionLabel,
  calorieRange: MealAnalysisV2Schema.fields.calorieRange,
  clarificationPrompts: MealAnalysisV2Schema.fields.clarificationPrompts,
});
export type AnalysisCandidate = typeof AnalysisCandidateSchema.Type;

export const AnalysisCandidateJSONSchema = JSONSchema.make(AnalysisCandidateSchema);


export function isModelProvenance(value: string): boolean {
  return MODEL_PROVENANCE_PATTERN.test(value);
}

export function decodeAnalyzeRequest(
  value: unknown,
): Effect.Effect<AnalyzeRequestV1, RequestRejected> {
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

  return Schema.decodeUnknown(AnalyzeRequestV1Schema, StrictDecodeOptions)(value).pipe(
    Effect.mapError(() => new RequestRejected("INVALID_REQUEST")),
    Effect.flatMap((request) => {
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
      if (image === null || image.byteLength < 3) {
        return Effect.fail(new RequestRejected("INVALID_IMAGE"));
      }
      if (image[0] !== 0xff || image[1] !== 0xd8 || image[2] !== 0xff) {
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
  return Schema.decodeUnknown(AnalysisCandidateSchema, StrictDecodeOptions)(value).pipe(
    Effect.mapError(() => new ModelFailure("MODEL_INVALID_RESPONSE")),
    Effect.flatMap((analysis) => validateAnalysisSemantics(analysis, captureMode)),
  );
}

export function decodeMealAnalysis(
  value: unknown,
  captureMode: CaptureMode,
): Effect.Effect<MealAnalysisV2, ModelFailure> {
  return Schema.decodeUnknown(MealAnalysisV2Schema, StrictDecodeOptions)(value).pipe(
    Effect.mapError(() => new ModelFailure("MODEL_INVALID_RESPONSE")),
    Effect.flatMap((analysis) => validateAnalysisSemantics(analysis, captureMode)),
  );
}

export function assembleMealAnalysis(
  value: unknown,
  provenance: string,
  captureMode: CaptureMode,
): Effect.Effect<MealAnalysisV2, ModelFailure> {
  return decodeAnalysisCandidate(value, captureMode).pipe(
    Effect.flatMap((candidate) =>
      decodeMealAnalysis(
        {
          schemaVersion: 2,
          model: provenance,
          ...candidate,
        },
        captureMode,
      ),
    ),
  );
}
