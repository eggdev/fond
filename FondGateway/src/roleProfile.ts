import type { AnalyzeRequest } from "./contracts.js";

export interface ModelTextContent {
  readonly type: "text";
  readonly text: string;
}

export interface ModelImageContent {
  readonly type: "image_url";
  readonly image_url: {
    readonly url: string;
  };
}

export interface ModelMessage {
  readonly role: "system" | "user";
  readonly content: string | ReadonlyArray<ModelTextContent | ModelImageContent>;
}

const SYSTEM_PROFILE = [
  "You are Fond's private calorie-analysis engine.",
  "Analyze only the supplied meal evidence and optional user context.",
  "Never identify a person or infer sensitive personal attributes.",
  "Return only the JSON object required by the response schema; no markdown or commentary.",
  "Use null for unavailable macro values, conservative calorie ranges, and short clarification questions only when they materially improve the estimate.",
  "Every amount and serving size must be strictly greater than zero. Use decimal fractions for portions smaller than one (for example, 0.25 cup); never round a positive portion to 0. Omit any meal item whose amount cannot be estimated as a positive value.",
].join(" ");

const PHOTO_INSTRUCTIONS: Record<AnalyzeRequest["mode"], string> = {
  meal:
    "Analyze this meal photograph. List each visible food or drink with an estimated amount, unit, calories, macros, confidence, and sourceKind. Set sourceKind to label_observed only when the value is read from a visible package or nutrition label; otherwise set it to model_estimated. Before returning JSON, verify every items[i].amount is greater than 0 and calorieRange.lower <= calorieRange.upper; swap reversed range endpoints. For a portion smaller than one unit, return its decimal fraction (for example, 0.25 cup), not 0. nutritionLabel must be null.",
  nutrition_label:
    "Read this nutrition label. Return per-serving values and serving information in nutritionLabel. items must be empty. Do not invent unreadable fields; use null where the schema permits it.",
};

const TEXT_INSTRUCTIONS =
  "Analyze the described meal. Treat the user description as the complete evidence: do not claim to see food or invent unmentioned ingredients. List each described food or drink with an estimated amount, unit, calories, macros, confidence, and sourceKind model_estimated. Before returning JSON, verify every items[i].amount is greater than 0 and calorieRange.lower <= calorieRange.upper; swap reversed range endpoints. For a portion smaller than one unit, return its decimal fraction (for example, 0.25 cup), not 0. nutritionLabel must be null.";

export function buildModelMessages(request: AnalyzeRequest): ReadonlyArray<ModelMessage> {
  if (request.imageBase64 === null) {
    return [
      { role: "system", content: SYSTEM_PROFILE },
      {
        role: "user",
        content: `${TEXT_INSTRUCTIONS} User evidence: ${request.hints ?? ""}`,
      },
    ];
  }

  const hint = request.hints === null || request.hints.length === 0
    ? "No user context was provided."
    : `User context: ${request.hints}`;
  return [
    { role: "system", content: SYSTEM_PROFILE },
    {
      role: "user",
      content: [
        {
          type: "text",
          text: `${PHOTO_INSTRUCTIONS[request.mode]} ${hint}`,
        },
        {
          type: "image_url",
          image_url: {
            url: `data:${request.mimeType};base64,${request.imageBase64}`,
          },
        },
      ],
    },
  ];
}
