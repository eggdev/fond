import type { ParsedPantryLine } from '@features/fond/model/catalog-types';
import * as Messages from '@features/fond/model/fond-messages';
import * as PantryParser from '@features/fond/model/pantry-parser';
import * as Contract from '@repo/fond/contract/fond';
import * as FondApiOrigin from '@repo/fond/ui/api-origin';
import * as Client from '@repo/sync/ui/client';
import { Array, Effect, Schema } from 'effect';
import { FetchHttpClient, HttpClient, HttpClientRequest } from 'effect/http';
import { Command } from 'effect/ui';

const ParsedPantryResponseSchema = Schema.Struct({
  items: Schema.Array(
    Schema.Struct({
      rawInput: Schema.String,
      itemId: Schema.String,
      displayName: Schema.String,
      storage: Schema.Literals(['freezer', 'fridge', 'pantry', 'counter']),
      amount: Schema.Number,
      unit: Schema.String,
      matchStatus: Schema.Literals(['verified', 'needs-review', 'custom']),
      suggestedItemId: Schema.NullOr(Schema.String),
      suggestedName: Schema.NullOr(Schema.String),
      confidence: Schema.NullOr(Schema.Number),
    }),
  ),
});

function parseRemotely(rawText: string) {
  return Effect.gen(function* () {
    const client = (yield* HttpClient.HttpClient).pipe(HttpClient.filterStatusOk);
    const request = HttpClientRequest.post(FondApiOrigin.apiUrl('/api/fond/pantry/parse')).pipe(
      HttpClientRequest.acceptJson,
      HttpClientRequest.setHeaders(FondApiOrigin.authHeaders()),
      HttpClientRequest.bodyJsonUnsafe({ text: rawText }),
    );
    const response = yield* client.execute(request);
    const json = yield* response.json;
    const decoded = yield* Schema.decodeUnknownEffect(ParsedPantryResponseSchema)(json);
    return decoded.items satisfies ReadonlyArray<ParsedPantryLine>;
  }).pipe(
    Effect.provide(FetchHttpClient.layer),
    Effect.match({
      onSuccess: (items) => items,
      onFailure: () => null,
    }),
  );
}

/** Parses free-text pantry lines (server parse with instant local fallback) and appends each lot. */
export class AddPantryLines extends Command.Service<AddPantryLines>()('fond/AddPantryLines', {
  args: {
    spaceId: Schema.String,
    rawText: Schema.String,
    addedBy: Schema.String,
    catalog: Messages.FondCatalogSchema,
  },
  success: Messages.FondMessage,
  mode: 'queue',
}) {
  static readonly layer = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) =>
        ({ spaceId, rawText, addedBy, catalog }) =>
          parseRemotely(rawText).pipe(
            Effect.map((remoteItems) => {
              const parsed =
                remoteItems !== null && Array.isReadonlyArrayNonEmpty(remoteItems)
                  ? remoteItems
                  : PantryParser.parsePantryLinesLocal(
                      rawText,
                      catalog.ingredients,
                      catalog.concepts,
                    );

              if (Array.isReadonlyArrayEmpty(parsed)) {
                return Messages.FondMessage.PantryAddFinished({
                  addedCount: 0,
                  error: 'No grocery lines were found. Enter one or more items and try again.',
                });
              }

              for (const item of parsed) {
                pool.run(Contract.addPantryItem, {
                  spaceId,
                  itemId: item.itemId,
                  displayName: item.displayName,
                  rawInput: item.rawInput,
                  storage: item.storage,
                  amount: item.amount,
                  unit: item.unit,
                  level: 'full',
                  matchStatus: item.matchStatus,
                  suggestedItemId: item.suggestedItemId,
                  suggestedName: item.suggestedName,
                  confidence: item.confidence,
                  addedBy,
                  useBy: null,
                });
              }

              return Messages.FondMessage.PantryAddFinished({
                addedCount: parsed.length,
                error: null,
              });
            }),
          ),
    ),
  );
}
