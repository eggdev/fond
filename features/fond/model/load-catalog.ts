import * as CatalogTypes from '@features/fond/model/catalog-types';
import * as Messages from '@features/fond/model/fond-messages';
import * as FondApiOrigin from '@repo/fond/ui/api-origin';
import { Effect } from 'effect';
import { FetchHttpClient, HttpClient, HttpClientRequest } from 'effect/http';
import { Command } from 'effect/ui';

/** Loads Fond ingredients, concepts, recipes, programs and snapshots from GET /api/fond/catalog. */
export class LoadCatalog extends Command.Service<LoadCatalog>()('fond/LoadCatalog', {
  args: {},
  success: Messages.FondMessage,
  mode: 'switch',
}) {
  static readonly layer = this.toLayer(
    Effect.succeed(() =>
      Effect.gen(function* () {
        const client = (yield* HttpClient.HttpClient).pipe(HttpClient.filterStatusOk);
        const request = HttpClientRequest.get(FondApiOrigin.apiUrl('/api/fond/catalog')).pipe(
          HttpClientRequest.acceptJson,
          HttpClientRequest.setHeaders(FondApiOrigin.authHeaders()),
        );
        const response = yield* client.execute(request);
        const payload = yield* response.json;
        if (!CatalogTypes.isFondCatalogPayload(payload)) {
          return Messages.FondMessage.CatalogFailed({
            error: 'Could not load the Fond catalog. Check your connection and try again.',
          });
        }
        return Messages.FondMessage.CatalogLoaded({ catalog: payload });
      }).pipe(
        Effect.provide(FetchHttpClient.layer),
        Effect.match({
          onSuccess: (message) => message,
          onFailure: () =>
            Messages.FondMessage.CatalogFailed({
              error: 'Could not load the Fond catalog. Check your connection and try again.',
            }),
        }),
      ),
    ),
  );
}
