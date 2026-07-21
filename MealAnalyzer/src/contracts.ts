import Ajv from "ajv";

import { MealAnalyzerError } from "./errors.js";

export const OPENAI_MODEL = "gpt-4.1-mini";
export const MAX_DECODED_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_BASE64_IMAGE_CHARACTERS = Math.ceil(MAX_DECODED_IMAGE_BYTES / 3) * 4;
const MAX_HINT_CODE_UNITS = 2_000;
const MAX_CHALLENGE_CODE_UNITS = 4_096;
const MAX_JSON_BYTES_PER_CODE_UNIT = 6;
const FIXED_REQUEST_JSON_HEADROOM_BYTES = 1_024;
export const MAX_REQUEST_BODY_BYTES =
  MAX_BASE64_IMAGE_CHARACTERS +
  (MAX_HINT_CODE_UNITS + MAX_CHALLENGE_CODE_UNITS) * MAX_JSON_BYTES_PER_CODE_UNIT +
  FIXED_REQUEST_JSON_HEADROOM_BYTES;

export type CaptureMode = "meal" | "nutrition_label";
export type Confidence = "low" | "medium" | "high";
export type ClarificationCode =
  | "oil"
  | "dressing"
  | "sauce"
  | "beverage"
  | "portion"
  | "label_field";

export interface AnalyzeRequestV1 {
  schemaVersion: 1;
  requestId: string;
  mode: CaptureMode;
  imageBase64: string;
  mimeType: "image/jpeg";
  imageSHA256: string;
  hints: string | null;
  challenge: string;
}

export interface MealAnalysisV1 {
  schemaVersion: 1;
  model: typeof OPENAI_MODEL;
  items: Array<{
    name: string;
    amount: number;
    unit: string;
    calories: number;
    proteinGrams: number | null;
    carbohydrateGrams: number | null;
    fatGrams: number | null;
    confidence: Confidence;
  }>;
  nutritionLabel: {
    servingSizeAmount: number;
    servingSizeUnit: string;
    servingsPerContainer: number | null;
    caloriesPerServing: number;
    proteinGramsPerServing: number | null;
    carbohydrateGramsPerServing: number | null;
    fatGramsPerServing: number | null;
    confidence: Confidence;
  } | null;
  calorieRange: { lower: number; upper: number };
  clarificationPrompts: Array<{
    code: ClarificationCode;
    question: string;
  }>;
}

const nullableNonnegativeNumberSchema = {
  anyOf: [{ type: "number", minimum: 0 }, { type: "null" }],
} as const;

const confidenceSchema = {
  type: "string",
  enum: ["low", "medium", "high"],
} as const;

const nutritionLabelSchema = {
  type: "object",
  properties: {
    servingSizeAmount: { type: "number", exclusiveMinimum: 0 },
    servingSizeUnit: { type: "string", minLength: 1 },
    servingsPerContainer: {
      anyOf: [{ type: "number", exclusiveMinimum: 0 }, { type: "null" }],
    },
    caloriesPerServing: { type: "number", minimum: 0 },
    proteinGramsPerServing: nullableNonnegativeNumberSchema,
    carbohydrateGramsPerServing: nullableNonnegativeNumberSchema,
    fatGramsPerServing: nullableNonnegativeNumberSchema,
    confidence: confidenceSchema,
  },
  required: [
    "servingSizeAmount",
    "servingSizeUnit",
    "servingsPerContainer",
    "caloriesPerServing",
    "proteinGramsPerServing",
    "carbohydrateGramsPerServing",
    "fatGramsPerServing",
    "confidence",
  ],
  additionalProperties: false,
} as const;

export const mealAnalysisV1Schema = {
  type: "object",
  properties: {
    schemaVersion: { type: "integer", const: 1 },
    model: { type: "string", enum: [OPENAI_MODEL] },
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string", minLength: 1 },
          amount: { type: "number", exclusiveMinimum: 0 },
          unit: { type: "string", minLength: 1 },
          calories: { type: "number", minimum: 0 },
          proteinGrams: nullableNonnegativeNumberSchema,
          carbohydrateGrams: nullableNonnegativeNumberSchema,
          fatGrams: nullableNonnegativeNumberSchema,
          confidence: confidenceSchema,
        },
        required: [
          "name",
          "amount",
          "unit",
          "calories",
          "proteinGrams",
          "carbohydrateGrams",
          "fatGrams",
          "confidence",
        ],
        additionalProperties: false,
      },
    },
    nutritionLabel: {
      anyOf: [nutritionLabelSchema, { type: "null" }],
    },
    calorieRange: {
      type: "object",
      properties: {
        lower: { type: "number", minimum: 0 },
        upper: { type: "number", minimum: 0 },
      },
      required: ["lower", "upper"],
      additionalProperties: false,
    },
    clarificationPrompts: {
      type: "array",
      items: {
        type: "object",
        properties: {
          code: {
            type: "string",
            enum: ["oil", "dressing", "sauce", "beverage", "portion", "label_field"],
          },
          question: { type: "string", minLength: 1 },
        },
        required: ["code", "question"],
        additionalProperties: false,
      },
    },
  },
  required: [
    "schemaVersion",
    "model",
    "items",
    "nutritionLabel",
    "calorieRange",
    "clarificationPrompts",
  ],
  additionalProperties: false,
} as const;

const analyzeRequestV1Schema = {
  type: "object",
  properties: {
    schemaVersion: { type: "integer", const: 1 },
    requestId: {
      type: "string",
      pattern: "^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$",
    },
    mode: { type: "string", enum: ["meal", "nutrition_label"] },
    imageBase64: { type: "string", minLength: 1 },
    mimeType: { type: "string" },
    imageSHA256: { type: "string", pattern: "^[0-9a-f]{64}$" },
    hints: {
      anyOf: [{ type: "string", maxLength: 2_000 }, { type: "null" }],
    },
    challenge: { type: "string", minLength: 1, maxLength: 4_096 },
  },
  required: [
    "schemaVersion",
    "requestId",
    "mode",
    "imageBase64",
    "mimeType",
    "imageSHA256",
    "hints",
    "challenge",
  ],
  additionalProperties: false,
} as const;

const ajv = new Ajv({ allErrors: true, strict: true });
const validateRequestShape = ajv.compile(analyzeRequestV1Schema);
const validateMealAnalysisShape = ajv.compile(mealAnalysisV1Schema);


function decodedBase64Length(value: string): number | null {
  if (value.length === 0 || value.length % 4 !== 0) {
    return null;
  }

  const padding = value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0;
  const contentLength = value.length - padding;
  for (let index = 0; index < contentLength; index += 1) {
    const code = value.charCodeAt(index);
    const isBase64Character =
      (code >= 48 && code <= 57) ||
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122) ||
      code === 43 ||
      code === 47;
    if (!isBase64Character) {
      return null;
    }
  }

  return (value.length / 4) * 3 - padding;
}

export function parseAnalyzeRequest(value: unknown): AnalyzeRequestV1 {
  if (!validateRequestShape(value)) {
    throw new MealAnalyzerError("INVALID_REQUEST", 400);
  }

  const request = value as AnalyzeRequestV1;
  if (request.mimeType !== "image/jpeg") {
    throw new MealAnalyzerError("UNSUPPORTED_IMAGE_TYPE", 415);
  }

  if (
    (request.hints !== null && request.hints.length > MAX_HINT_CODE_UNITS) ||
    request.challenge.length > MAX_CHALLENGE_CODE_UNITS
  ) {
    throw new MealAnalyzerError("INVALID_REQUEST", 400);
  }

  const decodedLength = decodedBase64Length(request.imageBase64);
  if (decodedLength === null) {
    throw new MealAnalyzerError("INVALID_IMAGE", 400);
  }
  if (decodedLength > MAX_DECODED_IMAGE_BYTES) {
    throw new MealAnalyzerError("IMAGE_TOO_LARGE", 413);
  }

  const jpegPrefix = atob(request.imageBase64.slice(0, 4));
  if (
    decodedLength < 3 ||
    jpegPrefix.charCodeAt(0) !== 0xff ||
    jpegPrefix.charCodeAt(1) !== 0xd8 ||
    jpegPrefix.charCodeAt(2) !== 0xff
  ) {
    throw new MealAnalyzerError("INVALID_IMAGE", 400);
  }

  return request;
}

export function validateMealAnalysis(
  value: unknown,
  captureMode: CaptureMode,
): value is MealAnalysisV1 {
  if (!validateMealAnalysisShape(value)) {
    return false;
  }

  const analysis = value as MealAnalysisV1;
  if (analysis.calorieRange.lower > analysis.calorieRange.upper) {
    return false;
  }

  return captureMode === "meal"
    ? analysis.nutritionLabel === null
    : analysis.nutritionLabel !== null;
}
