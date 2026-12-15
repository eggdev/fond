import type { FondCatalogPayload } from '@features/fond/model/catalog-types';
import * as Messages from '@features/fond/model/fond-messages';
import * as PantryParser from '@features/fond/model/pantry-parser';
import * as Contract from '@repo/fond/contract/fond';
import * as FondApiOrigin from '@repo/fond/ui/api-origin';
import * as Client from '@repo/sync/ui/client';
import type { SyncClient } from '@repo/sync/ui/client';
import { Array, Effect, Schema } from 'effect';
import { FetchHttpClient, HttpClient, HttpClientRequest } from 'effect/http';
import { Command } from 'effect/ui';

function postRemoteSeed(spaceId: string) {
  return Effect.gen(function* () {
    const client = (yield* HttpClient.HttpClient).pipe(HttpClient.filterStatusOk);
    const request = HttpClientRequest.post(FondApiOrigin.apiUrl('/api/fond/seed')).pipe(
      HttpClientRequest.acceptJson,
      HttpClientRequest.setHeaders(FondApiOrigin.authHeaders()),
      HttpClientRequest.bodyJsonUnsafe({ spaceId }),
    );
    yield* client.execute(request);
    return true;
  }).pipe(
    Effect.provide(FetchHttpClient.layer),
    Effect.match({
      onSuccess: () => true,
      onFailure: () => false,
    }),
  );
}

function seedLocallyFromSnapshot(pool: SyncClient, spaceId: string, catalog: FondCatalogPayload) {
  for (const [index, profile] of catalog.profilesSnapshot.entries()) {
    pool.run(Contract.upsertProfile, {
      id: profile.id,
      spaceId,
      name: profile.name,
      role: profile.role,
      initials: profile.initials,
      colorSlot: index,
      phase: profile.blueprint.phase,
      kcalTarget: profile.nutrition.targets.kcal,
      proteinTarget: profile.nutrition.targets.protein,
      carbsTarget: profile.nutrition.targets.carbs,
      fatTarget: profile.nutrition.targets.fat,
      trainingKcalTarget:
        profile.nutrition.training_day_targets?.kcal ?? profile.nutrition.targets.kcal,
      restKcalTarget: profile.nutrition.rest_day_targets?.kcal ?? profile.nutrition.targets.kcal,
      stepsDaily: profile.blueprint.steps_daily,
      programId: profile.fitness.program_id,
      avoidList: [...profile.nutrition.avoid],
      setupComplete: profile.setup_complete,
    });
  }

  for (const lot of catalog.pantrySnapshot) {
    const parsed = PantryParser.parsePantryLinesLocal(
      lot.raw,
      catalog.ingredients,
      catalog.concepts,
    )[0];
    if (!parsed) {
      continue;
    }
    pool.run(Contract.addPantryItem, {
      spaceId,
      itemId: parsed.itemId,
      displayName: parsed.displayName,
      rawInput: lot.raw,
      storage: lot.storage,
      amount: lot.amount,
      unit: parsed.unit,
      level: 'full',
      matchStatus: parsed.matchStatus,
      suggestedItemId: parsed.suggestedItemId,
      suggestedName: parsed.suggestedName,
      confidence: parsed.confidence,
      addedBy: 'seed',
      useBy: lot.use_by,
    });
  }
}

/** Seeds a household space via POST /api/fond/seed and reloads the six Fond sync groups. */
export class SeedHousehold extends Command.Service<SeedHousehold>()('fond/SeedHousehold', {
  args: {
    spaceId: Schema.String,
    catalog: Messages.FondCatalogSchema,
  },
  success: Messages.FondMessage,
  mode: 'queue',
}) {
  static readonly layer = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) =>
        ({ spaceId, catalog }) =>
          postRemoteSeed(spaceId).pipe(
            Effect.flatMap((seededRemote) => {
              if (seededRemote) {
                return Effect.all(
                  [
                    Client.loadGroup(Contract.pantryOf, spaceId),
                    Client.loadGroup(Contract.profilesOf, spaceId),
                    Client.loadGroup(Contract.checkinsOf, spaceId),
                    Client.loadGroup(Contract.mealVotesOf, spaceId),
                    Client.loadGroup(Contract.mealLogsOf, spaceId),
                    Client.loadGroup(Contract.shoppingListOf, spaceId),
                  ],
                  { concurrency: 'unbounded' },
                ).pipe(
                  Effect.provideService(Client.ClientSync, pool),
                  Effect.as(Messages.FondMessage.SeedFinished({ error: null })),
                );
              }

              if (
                Array.isReadonlyArrayEmpty(catalog.pantrySnapshot) &&
                Array.isReadonlyArrayEmpty(catalog.profilesSnapshot)
              ) {
                return Effect.succeed(
                  Messages.FondMessage.SeedFinished({
                    error: 'Could not import kitchen data. Check your connection and try again.',
                  }),
                );
              }

              return Effect.sync(() => {
                seedLocallyFromSnapshot(pool, spaceId, catalog);
                return Messages.FondMessage.SeedFinished({ error: null });
              });
            }),
            Effect.match({
              onSuccess: (message) => message,
              onFailure: () =>
                Messages.FondMessage.SeedFinished({
                  error: 'Could not import kitchen data. Check your connection and try again.',
                }),
            }),
          ),
    ),
  );
}
