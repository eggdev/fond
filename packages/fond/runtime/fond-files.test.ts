import { expect, test } from 'bun:test';

import * as Contract from '@repo/fond/contract/fond';
import * as ProfileRepo from '@repo/fond/repo/household-profile';
import * as PantryRepo from '@repo/fond/repo/pantry-item';
import * as FondFiles from '@repo/fond/runtime/fond-files.server';
import * as FondRoutes from '@repo/fond/runtime/routes.server';
import * as TestingFond from '@repo/fond/testing/fond';
import { Database } from '@repo/sync/service/database';
import * as EventLog from '@repo/sync/service/event-log';
import { Effect, Layer } from 'effect';
import { HttpServerRequest, HttpServerResponse } from 'effect/http';

function sendSeedRequest() {
  return FondRoutes.fondSeedRouteHandler.handle(
    HttpServerRequest.fromWeb(
      new Request('http://api.test/api/fond/seed', {
        method: 'POST',
        body: JSON.stringify({ spaceId: 'general' }),
        headers: { 'x-dev-organization-id': 'org-seed-test' },
      }),
    ),
  );
}

test('loads real Fond ingredients, recipes, programs, pantry, and profiles from repo root', async () => {
  const catalog = await Effect.runPromise(FondFiles.loadFondCatalog());
  expect(catalog.ingredients.length).toBeGreaterThanOrEqual(170);
  expect(catalog.concepts.length).toBeGreaterThan(10);
  expect(catalog.recipes.length).toBeGreaterThanOrEqual(38);
  expect(catalog.programs.length).toBeGreaterThanOrEqual(2);
  expect(catalog.pantrySnapshot.length).toBe(8);
  expect(catalog.profilesSnapshot.length).toBe(2);

  const programIds = catalog.programs.map((program) => program.id);
  expect(programIds).toContain('shred-upper-lower-4day');
  expect(programIds).toContain('pilates-sculpt-peloton-4day');
});

test('Fond HTTP routes serve catalog, parse pantry, generate calendar.ics, and seed idempotently', async () => {
  const catalogRes = await Effect.runPromise(
    FondRoutes.fondCatalogRouteHandler.handle(
      HttpServerRequest.fromWeb(new Request('http://api.test/api/fond/catalog')),
    ),
  );
  expect(catalogRes.status).toBe(200);
  const catalogJson = (await HttpServerResponse.toWeb(catalogRes).json()) as {
    ingredients: unknown[];
    recipes: unknown[];
  };
  expect(catalogJson.ingredients.length).toBeGreaterThanOrEqual(170);
  expect(catalogJson.recipes.length).toBeGreaterThanOrEqual(38);

  const parseRes = await Effect.runPromise(
    FondRoutes.fondParsePantryRouteHandler.handle(
      HttpServerRequest.fromWeb(
        new Request('http://api.test/api/fond/pantry/parse', {
          method: 'POST',
          body: JSON.stringify({ text: 'chicken breast\ntortilla chips\npopcorn' }),
        }),
      ),
    ),
  );
  expect(parseRes.status).toBe(200);
  const parseJson = (await HttpServerResponse.toWeb(parseRes).json()) as {
    items: { matchStatus: string; itemId: string }[];
  };
  expect(parseJson.items[0]?.matchStatus).toBe('verified');
  expect(parseJson.items[1]?.matchStatus).toBe('needs-review');
  expect(parseJson.items[2]?.matchStatus).toBe('needs-review');

  const calRes = await Effect.runPromise(
    FondRoutes.fondCalendarRouteHandler.handle(
      HttpServerRequest.fromWeb(new Request('http://api.test/api/fond/calendar.ics')),
    ),
  );
  expect(calRes.status).toBe(200);
  const calText = await HttpServerResponse.toWeb(calRes).text();
  expect(calText).toContain('BEGIN:VCALENDAR');
  expect(calText).toContain('BEGIN:VEVENT');
  expect(calText).toContain('END:VCALENDAR');

  const seedLayer = EventLog.eventLog([Contract.fondContract]).pipe(
    Layer.provideMerge(TestingFond.FondTest()),
  );
  const seeded = await Effect.runPromise(
    Effect.gen(function* () {
      const first = yield* sendSeedRequest();
      const repeat = yield* sendSeedRequest();
      const db = yield* Database;
      const lots = yield* PantryRepo.listPantryItems(db, 'org-seed-test');
      const profiles = yield* ProfileRepo.listHouseholdProfiles(db, 'org-seed-test');
      return { firstStatus: first.status, repeatStatus: repeat.status, lots, profiles };
    }).pipe(Effect.provide(seedLayer)),
  );

  expect(seeded.firstStatus).toBe(200);
  expect(seeded.repeatStatus).toBe(200);
  expect(seeded.lots).toHaveLength(8);
  expect(seeded.profiles).toHaveLength(2);

  const tortillaLot = seeded.lots.find((lot) => lot.rawInput === 'tortilla chips');
  const popcornLot = seeded.lots.find((lot) => lot.rawInput === 'popcorn');
  const chickenLot = seeded.lots.find((lot) => lot.rawInput === 'Chicken breast');
  expect(tortillaLot?.matchStatus).toBe('needs-review');
  expect(tortillaLot?.suggestedItemId).toBe('flour-tortilla');
  expect(popcornLot?.matchStatus).toBe('needs-review');
  expect(popcornLot?.suggestedItemId).toBe('frozen-corn');
  expect(chickenLot?.matchStatus).toBe('verified');
  expect(chickenLot?.itemId).toBe('chicken-breast');
});
