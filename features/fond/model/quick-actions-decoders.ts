import * as Types from '@features/fond/model/quick-actions-types';
import * as FondApiOrigin from '@repo/fond/ui/api-origin';
import { Effect, Option, Schema } from 'effect';
import { FetchHttpClient, HttpClient, HttpClientRequest } from 'effect/http';

const ErrorPayloadSchema = Schema.Struct({
  error: Schema.optionalKey(Schema.String),
  message: Schema.optionalKey(Schema.String),
});

const MealPhotoResponseSchema = Schema.Struct({
  meal: Types.ParsedMealDraftSchema,
  savedMealId: Schema.NullOr(Schema.String),
  runtime: Schema.optionalKey(Schema.NullOr(Schema.String)),
});

const ServerReceiptItemSchema = Schema.Struct({
  rawLine: Schema.optionalKey(Schema.String),
  rawInput: Schema.optionalKey(Schema.String),
  itemId: Schema.String,
  displayName: Schema.String,
  storage: Types.PantryStorageSchema,
  amount: Schema.Number,
  unit: Schema.String,
  matchStatus: Types.PantryMatchStatusSchema,
  suggestedItemId: Schema.NullOr(Schema.String),
  suggestedName: Schema.NullOr(Schema.String),
  confidence: Schema.NullOr(Schema.Number),
});

const ReceiptPhotoResponseSchema = Schema.Struct({
  store: Schema.NullOr(Schema.String),
  items: Schema.Array(ServerReceiptItemSchema),
  savedCount: Schema.optionalKey(Schema.Number),
  runtime: Schema.optionalKey(Schema.NullOr(Schema.String)),
});

const AgentChatResponseSchema = Schema.Struct({
  reply: Schema.String,
  executedActions: Schema.Array(Types.ExecutedActionSchema),
  model: Schema.optionalKey(Schema.NullOr(Schema.String)),
  runtime: Schema.optionalKey(Schema.NullOr(Schema.String)),
});

export type JsonPostResult =
  | { readonly ok: true; readonly data: unknown }
  | { readonly ok: false; readonly error: string };

export function readErrorMessage(payload: unknown, fallback: string): string {
  const decoded = Schema.decodeUnknownOption(ErrorPayloadSchema)(payload);
  if (Option.isSome(decoded)) {
    if (decoded.value.error && decoded.value.error.trim().length > 0) {
      return decoded.value.error.trim();
    }
    if (decoded.value.message && decoded.value.message.trim().length > 0) {
      return decoded.value.message.trim();
    }
  }
  return fallback;
}

/** Sends an authenticated JSON POST to a Fond API route using cookie or Bearer auth. */
export function authorizedJsonPost(
  path: `/${string}`,
  payload: unknown,
): Effect.Effect<JsonPostResult> {
  return Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const request = HttpClientRequest.post(FondApiOrigin.apiUrl(path)).pipe(
      HttpClientRequest.acceptJson,
      HttpClientRequest.setHeaders(FondApiOrigin.authHeaders()),
      HttpClientRequest.bodyJsonUnsafe(payload),
    );
    const response = yield* client.execute(request);
    const parsed = yield* response.json.pipe(Effect.orElseSucceed(() => null));
    if (response.status < 200 || response.status >= 300) {
      return {
        ok: false as const,
        error: readErrorMessage(parsed, `Request failed (${response.status}).`),
      };
    }
    return { ok: true as const, data: parsed };
  }).pipe(
    Effect.provide(FetchHttpClient.layer),
    Effect.provideService(FetchHttpClient.RequestInit, { credentials: 'include' }),
    Effect.match({
      onSuccess: (result) => result,
      onFailure: () => ({
        ok: false as const,
        error: 'Could not reach the Fond server. Check your connection and try again.',
      }),
    }),
  );
}

export function buildOptionalPhotoFields(
  imageBase64: string | null,
  mimeType: string | null,
): globalThis.Record<string, string> {
  const fields: globalThis.Record<string, string> = {};
  if (imageBase64 && imageBase64.trim().length > 0) {
    fields['imageBase64'] = imageBase64;
    if (mimeType && mimeType.trim().length > 0) {
      fields['mimeType'] = mimeType;
    }
  }
  return fields;
}

export function toMealParseMessage(result: JsonPostResult): Types.QuickActionsMessageType {
  if (!result.ok) {
    return Types.QuickActionsMessage.MealParseFinished({
      ok: false,
      meal: null,
      savedMealId: null,
      runtime: null,
      error: result.error,
    });
  }
  const decoded = Schema.decodeUnknownOption(MealPhotoResponseSchema)(result.data);
  if (Option.isNone(decoded)) {
    return Types.QuickActionsMessage.MealParseFinished({
      ok: false,
      meal: null,
      savedMealId: null,
      runtime: null,
      error: 'Could not read meal estimate. Try again.',
    });
  }
  return Types.QuickActionsMessage.MealParseFinished({
    ok: true,
    meal: decoded.value.meal,
    savedMealId: decoded.value.savedMealId,
    runtime: decoded.value.runtime ?? null,
    error: null,
  });
}

export function toReceiptParseMessage(result: JsonPostResult): Types.QuickActionsMessageType {
  if (!result.ok) {
    return Types.QuickActionsMessage.ReceiptParseFinished({
      ok: false,
      store: null,
      items: [],
      savedCount: 0,
      runtime: null,
      error: result.error,
    });
  }
  const decoded = Schema.decodeUnknownOption(ReceiptPhotoResponseSchema)(result.data);
  if (Option.isNone(decoded)) {
    return Types.QuickActionsMessage.ReceiptParseFinished({
      ok: false,
      store: null,
      items: [],
      savedCount: 0,
      runtime: null,
      error: 'Could not read receipt scan. Try again.',
    });
  }
  const items: ReadonlyArray<Types.ParsedReceiptItem> = decoded.value.items.map((item) => ({
    rawInput: item.rawInput ?? item.rawLine ?? item.displayName,
    itemId: item.itemId,
    displayName: item.displayName,
    storage: item.storage,
    amount: item.amount,
    unit: item.unit,
    matchStatus: item.matchStatus,
    suggestedItemId: item.suggestedItemId,
    suggestedName: item.suggestedName,
    confidence: item.confidence,
    selected: true,
  }));
  return Types.QuickActionsMessage.ReceiptParseFinished({
    ok: true,
    store: decoded.value.store,
    items,
    savedCount: decoded.value.savedCount ?? 0,
    runtime: decoded.value.runtime ?? null,
    error: null,
  });
}

export function toAgentChatMessage(result: JsonPostResult): Types.QuickActionsMessageType {
  if (!result.ok) {
    return Types.QuickActionsMessage.AgentChatFinished({
      ok: false,
      reply: '',
      executedActions: [],
      model: null,
      runtime: null,
      error: result.error,
    });
  }
  const decoded = Schema.decodeUnknownOption(AgentChatResponseSchema)(result.data);
  if (Option.isNone(decoded)) {
    return Types.QuickActionsMessage.AgentChatFinished({
      ok: false,
      reply: '',
      executedActions: [],
      model: null,
      runtime: null,
      error: 'Could not read Fond coach reply. Try again.',
    });
  }
  return Types.QuickActionsMessage.AgentChatFinished({
    ok: true,
    reply: decoded.value.reply,
    executedActions: decoded.value.executedActions,
    model: decoded.value.model ?? null,
    runtime: decoded.value.runtime ?? null,
    error: null,
  });
}
