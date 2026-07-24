import { Context, Effect, Layer } from "effect";

import {
  AnalysisCandidateJSONSchema,
  assembleMealAnalysis,
  type AnalyzeRequest,
  type MealAnalysisV3,
} from "./contracts.js";
import { ModelFailure } from "./errors.js";
import { buildModelMessages } from "./roleProfile.js";

export interface VllmClientConfiguration {
  readonly baseUrl: URL;
  readonly servedModelName: string;
  readonly provenance: string;
  readonly timeoutMilliseconds: number;
}

export interface VllmClientService {
  readonly analyze: (
    request: AnalyzeRequest,
  ) => Effect.Effect<MealAnalysisV3, ModelFailure>;
  readonly checkHealth: Effect.Effect<void, ModelFailure>;
}

export class VllmClient extends Context.Tag("fond/VllmClient")<
  VllmClient,
  VllmClientService
>() {}

type Fetch = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

interface CompletionEnvelope {
  readonly choices: ReadonlyArray<{
    readonly finish_reason: unknown;
    readonly message: {
      readonly content: unknown;
      readonly refusal?: unknown;
    };
  }>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function decodeCompletionEnvelope(value: unknown): CompletionEnvelope | null {
  if (!isRecord(value) || !Array.isArray(value.choices) || value.choices.length !== 1) {
    return null;
  }
  const choice = value.choices[0];
  if (!isRecord(choice) || !isRecord(choice.message)) {
    return null;
  }
  return {
    choices: [
      {
        finish_reason: choice.finish_reason,
        message: {
          content: choice.message.content,
          ...(Object.hasOwn(choice.message, "refusal")
            ? { refusal: choice.message.refusal }
            : {}),
        },
      },
    ],
  };
}

function fetchWithTimeout(
  fetchImplementation: Fetch,
  input: string,
  init: RequestInit,
  timeoutMilliseconds: number,
): Effect.Effect<Response, ModelFailure> {
  return Effect.tryPromise({
    try: async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMilliseconds);
      try {
        return await fetchImplementation(input, { ...init, signal: controller.signal });
      } finally {
        clearTimeout(timeout);
      }
    },
    catch: (error) =>
      error instanceof DOMException && error.name === "AbortError"
        ? new ModelFailure("MODEL_TIMEOUT")
        : new ModelFailure("MODEL_NETWORK_ERROR"),
  });
}

function responseJson(response: Response): Effect.Effect<unknown, ModelFailure> {
  return Effect.tryPromise({
    try: () => response.json() as Promise<unknown>,
    catch: () => new ModelFailure("MODEL_INVALID_RESPONSE"),
  });
}


export function makeVllmClient(
  configuration: VllmClientConfiguration,
  fetchImplementation: Fetch = fetch,
): VllmClientService {
  const endpoint = new URL("/v1/chat/completions", configuration.baseUrl).toString();
  const healthEndpoint = new URL("/health", configuration.baseUrl).toString();

  const analyze: VllmClientService["analyze"] = (request) =>
    fetchWithTimeout(
      fetchImplementation,
      endpoint,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          model: configuration.servedModelName,
          messages: buildModelMessages(request),
          temperature: 0,
          top_k: 1,
          max_tokens: 2_048,
          stream: false,
          chat_template_kwargs: { enable_thinking: false },
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "fond_analysis_candidate",
              strict: true,
              schema: AnalysisCandidateJSONSchema,
            },
          },
        }),
      },
      configuration.timeoutMilliseconds,
    ).pipe(
      Effect.flatMap((response) => {
        if (!response.ok) {
          return Effect.fail(
            new ModelFailure(
              response.status === 503 ? "MODEL_UNAVAILABLE" : "MODEL_UPSTREAM_ERROR",
            ),
          );
        }
        return responseJson(response);
      }),
      Effect.flatMap((value) => {
        const completion = decodeCompletionEnvelope(value);
        if (completion === null) {
          return Effect.fail(new ModelFailure("MODEL_INVALID_RESPONSE"));
        }
        const choice = completion.choices[0]!;
        if (typeof choice.message.refusal === "string" && choice.message.refusal.length > 0) {
          return Effect.fail(new ModelFailure("MODEL_REFUSED"));
        }
        if (choice.finish_reason !== "stop") {
          return Effect.fail(new ModelFailure("MODEL_INCOMPLETE"));
        }
        const content = choice.message.content;
        if (typeof content !== "string") {
          return Effect.fail(new ModelFailure("MODEL_INVALID_RESPONSE"));
        }
        return Effect.try({
          try: (): unknown => JSON.parse(content),
          catch: () => new ModelFailure("MODEL_INVALID_RESPONSE"),
        });
      }),
      Effect.flatMap((candidate) =>
        assembleMealAnalysis(candidate, configuration.provenance, request.mode),
      ),
    );

  const checkHealth = fetchWithTimeout(
    fetchImplementation,
    healthEndpoint,
    { method: "GET" },
    configuration.timeoutMilliseconds,
  ).pipe(
    Effect.flatMap((response) =>
      response.ok
        ? Effect.void
        : Effect.fail(new ModelFailure("MODEL_UNAVAILABLE")),
    ),
  );

  return VllmClient.of({ analyze, checkHealth });
}

export function VllmClientLive(configuration: VllmClientConfiguration) {
  return Layer.succeed(VllmClient, makeVllmClient(configuration));
}
