import { Effect } from "effect";
import { describe, expect, it } from "vitest";

import type { AnalyzeRequest } from "../src/contracts.js";
import { buildModelMessages } from "../src/roleProfile.js";
import {
  makeVllmClient,
  type VllmClientConfiguration,
} from "../src/vllmClient.js";

const configuration: VllmClientConfiguration = {
  baseUrl: new URL("http://vllm:8000"),
  servedModelName: "fond-calorie-analyzer",
  provenance:
    "nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning-NVFP4@dc5f0b0bfddf8b6e0f5891475be9af05b80126fe#nvfp4",
  timeoutMilliseconds: 5_000,
};

function ownProperty(value: unknown, key: string): unknown {
  if (
    typeof value !== "object" ||
    value === null ||
    !Object.hasOwn(value, key)
  ) {
    throw new Error(`missing request property: ${key}`);
  }
  return Reflect.get(value, key);
}

const request = (mode: AnalyzeRequest["mode"] = "meal"): AnalyzeRequest => ({
  schemaVersion: 3,
  requestId: "123e4567-e89b-42d3-a456-426614174000",
  mode,
  imageBase64: "/9j/2Q==",
  mimeType: "image/jpeg",
  imageSHA256: "32461d5bd1773012acef0ba15636752949bd7c2ce50f9172159d9f56cf0dd9af",
  hints: "sauce on the side",
  challenge: "test-challenge",
});

const textRequest = (): AnalyzeRequest => ({
  ...request(),
  imageBase64: null,
  mimeType: null,
  imageSHA256: null,
  hints: "Lunch: turkey sandwich, apple, and sparkling water",
});

const candidate = {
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
};



function completion(content: unknown, finishReason = "stop"): Response {
  return Response.json({
    choices: [
      {
        finish_reason: finishReason,
        message: { content: typeof content === "string" ? content : JSON.stringify(content) },
      },
    ],
  });
}

describe("Fond calorie role profile", () => {
  it("sends exactly one JPEG and a bounded mode-specific prompt", () => {
    const messages = buildModelMessages(request());
    const serialized = JSON.stringify(messages);

    expect(messages).toHaveLength(2);
    expect(messages[0]).toMatchObject({ role: "system" });
    expect(messages[1]?.content).toEqual([
      expect.objectContaining({ type: "text" }),
      {
        type: "image_url",
        image_url: { url: "data:image/jpeg;base64,/9j/2Q==" },
      },
    ]);
    expect(serialized.match(/data:image\/jpeg;base64/g)).toHaveLength(1);
    expect(serialized.length).toBeLessThan(10_000);
    expect(JSON.stringify(messages[1])).toContain(
      "calorieRange.lower <= calorieRange.upper",
    );
    expect(serialized).toContain("meal photograph");
    expect(serialized).toContain("sauce on the side");
    expect(serialized).toContain("strictly greater than zero");
    expect(serialized).toContain("0.25 cup");
    expect(JSON.stringify(messages[1])).toContain("items[i].amount");
  });

  it("uses the nutrition-label instructions for label capture", () => {
    expect(JSON.stringify(buildModelMessages(request("nutrition_label")))).toContain(
      "nutrition label",
    );
  });

  it("sends a text-only meal description without image content", () => {
    const messages = buildModelMessages(textRequest());
    const serialized = JSON.stringify(messages);

    expect(messages).toHaveLength(2);
    expect(messages[1]?.content).toEqual(expect.any(String));
    expect(serialized).toContain("turkey sandwich");
    expect(serialized).toContain("described meal");
    expect(serialized).not.toContain("image_url");
    expect(serialized).not.toContain("base64");
  });
});

describe("vLLM client", () => {
  it("requests strict JSON schema and assembles the authoritative response envelope", async () => {
    const calls: Array<readonly [string | URL | Request, RequestInit | undefined]> = [];
    const fetch = async (
      input: string | URL | Request,
      init?: RequestInit,
    ): Promise<Response> => {
      calls.push([input, init]);
      return completion(candidate);
    };
    const client = makeVllmClient(configuration, fetch);

    await expect(Effect.runPromise(client.analyze(request()))).resolves.toEqual({
      schemaVersion: 3,
      model: configuration.provenance,
      ...candidate,
    });

    expect(calls).toHaveLength(1);
    const [url, init] = calls[0]!;
    expect(url).toBe("http://vllm:8000/v1/chat/completions");
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    expect(body).toMatchObject({
      model: "fond-calorie-analyzer",
      temperature: 0,
      top_k: 1,
      stream: false,
      chat_template_kwargs: { enable_thinking: false },
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "fond_analysis_candidate",
          strict: true,
        },
      },
    });
    const responseFormat = ownProperty(body, "response_format");
    const jsonSchema = ownProperty(responseFormat, "json_schema");
    const schema = ownProperty(jsonSchema, "schema");
    const properties = ownProperty(schema, "properties");
    const items = ownProperty(properties, "items");
    const itemSchema = ownProperty(items, "items");
    const itemProperties = ownProperty(itemSchema, "properties");
    expect(ownProperty(itemProperties, "amount")).toEqual({ type: "number" });
  });

  it("canonicalizes reversed calorie-range endpoints", async () => {
    const client = makeVllmClient(
      configuration,
      async () =>
        completion({ ...candidate, calorieRange: { lower: 500, upper: 400 } }),
    );

    await expect(Effect.runPromise(client.analyze(request()))).resolves.toMatchObject({
      calorieRange: { lower: 400, upper: 500 },
    });
  });

  it.each([
    ["invalid JSON", completion("not-json"), "MODEL_INVALID_RESPONSE"],
    [
      "zero model amount",
      completion({
        ...candidate,
        items: candidate.items.map((item) => ({ ...item, amount: 0 })),
      }),
      "MODEL_INVALID_RESPONSE",
    ],
    ["truncated completion", completion(candidate, "length"), "MODEL_INCOMPLETE"],
    ["upstream failure", new Response(null, { status: 500 }), "MODEL_UPSTREAM_ERROR"],
  ])("rejects %s", async (_name, response, code) => {
    const client = makeVllmClient(configuration, async () => response);

    await expect(
      Effect.runPromise(Effect.flip(client.analyze(request()))),
    ).resolves.toMatchObject({ code });
  });

  it("maps fetch failures without exposing upstream details", async () => {
    const client = makeVllmClient(configuration, async () => {
      throw new Error("private upstream detail");
    });

    await expect(
      Effect.runPromise(Effect.flip(client.analyze(request()))),
    ).resolves.toMatchObject({ code: "MODEL_NETWORK_ERROR" });
  });
});
