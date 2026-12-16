import { expect, test } from 'bun:test';

import * as Contract from '@repo/fond/contract/fond';
import * as ProfileRepo from '@repo/fond/repo/household-profile';
import * as PantryRepo from '@repo/fond/repo/pantry-item';
import * as FondFiles from '@repo/fond/runtime/fond-files.server';
import * as FondRoutes from '@repo/fond/runtime/routes.server';
import * as TestingFond from '@repo/fond/testing/fond';
import { ActorsDev } from '@repo/identity/runtime/dev.server';
import { Actors } from '@repo/identity/service/actors';
import { Database } from '@repo/sync/service/database';
import * as EventLog from '@repo/sync/service/event-log';
import { Effect, Layer } from 'effect';
import { HttpServerRequest, HttpServerResponse } from 'effect/http';

const lockedActors = Layer.succeed(Actors, {
  access: 'sign-in',
  fromHeaders: () => Effect.die('missing session'),
});

const publicActors = Layer.succeed(Actors, {
  access: 'public',
  fromHeaders: () => Effect.die('public mode'),
});

function sendSeedRequest(spaceId = 'general', extraHeaders?: globalThis.Record<string, string>) {
  return FondRoutes.fondSeedRouteHandler.handle(
    HttpServerRequest.fromWeb(
      new Request('http://api.test/api/fond/seed', {
        method: 'POST',
        body: JSON.stringify({ spaceId }),
        headers: {
          'content-type': 'application/json',
          'x-dev-organization-id': 'org-seed-test',
          ...extraHeaders,
        },
      }),
    ),
  );
}

test('loads real Fond ingredients, recipes, programs, pantry, and profiles from repo root with caching', async () => {
  const catalog = await Effect.runPromise(FondFiles.loadFondCatalog());
  const cached = await Effect.runPromise(FondFiles.loadFondCatalog());
  expect(cached).toBe(catalog);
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
    FondRoutes.fondCatalogRouteHandler
      .handle(HttpServerRequest.fromWeb(new Request('http://api.test/api/fond/catalog')))
      .pipe(Effect.provide(ActorsDev)),
  );
  expect(catalogRes.status).toBe(200);
  const catalogJson = (await HttpServerResponse.toWeb(catalogRes).json()) as {
    ingredients: unknown[];
    recipes: unknown[];
    pantrySnapshot: unknown[];
    profilesSnapshot: unknown[];
  };
  expect(catalogJson.ingredients.length).toBeGreaterThanOrEqual(170);
  expect(catalogJson.recipes.length).toBeGreaterThanOrEqual(38);
  expect(catalogJson.pantrySnapshot.length).toBe(8);
  expect(catalogJson.profilesSnapshot.length).toBe(2);

  const parseRes = await Effect.runPromise(
    FondRoutes.fondParsePantryRouteHandler
      .handle(
        HttpServerRequest.fromWeb(
          new Request('http://api.test/api/fond/pantry/parse', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ text: 'chicken breast\ntortilla chips\npopcorn' }),
          }),
        ),
      )
      .pipe(Effect.provide(ActorsDev)),
  );
  expect(parseRes.status).toBe(200);
  const parseJson = (await HttpServerResponse.toWeb(parseRes).json()) as {
    items: { matchStatus: string; itemId: string }[];
  };
  expect(parseJson.items[0]?.matchStatus).toBe('verified');
  expect(parseJson.items[1]?.matchStatus).toBe('needs-review');
  expect(parseJson.items[2]?.matchStatus).toBe('needs-review');

  const calRes = await Effect.runPromise(
    FondRoutes.fondCalendarRouteHandler
      .handle(HttpServerRequest.fromWeb(new Request('http://api.test/api/fond/calendar.ics')))
      .pipe(Effect.provide(ActorsDev)),
  );
  expect(calRes.status).toBe(200);
  const calText = await HttpServerResponse.toWeb(calRes).text();
  expect(calText).toContain('BEGIN:VCALENDAR');
  expect(calText).toContain('BEGIN:VEVENT');
  expect(calText).toContain('END:VCALENDAR');

  const seedLayer = Layer.merge(
    EventLog.eventLog([Contract.fondContract]).pipe(Layer.provideMerge(TestingFond.FondTest())),
    ActorsDev,
  );
  const seeded = await Effect.runPromise(
    Effect.gen(function* () {
      const first = yield* sendSeedRequest();
      const repeat = yield* sendSeedRequest();
      const forbiddenSpace = yield* sendSeedRequest('private-other-space');
      const db = yield* Database;
      const lots = yield* PantryRepo.listPantryItems(db, 'org-seed-test');
      const profiles = yield* ProfileRepo.listHouseholdProfiles(db, 'org-seed-test');
      return {
        firstStatus: first.status,
        repeatStatus: repeat.status,
        forbiddenStatus: forbiddenSpace.status,
        lots,
        profiles,
      };
    }).pipe(Effect.provide(seedLayer)),
  );

  expect(seeded.firstStatus).toBe(200);
  expect(seeded.repeatStatus).toBe(200);
  expect(seeded.forbiddenStatus).toBe(403);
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

test('Fond routes fail closed without auth, omit personal snapshots on unauth catalog, and enforce Origin + JSON', async () => {
  const unauthCatalog = await Effect.runPromise(
    FondRoutes.fondCatalogRouteHandler
      .handle(HttpServerRequest.fromWeb(new Request('http://api.test/api/fond/catalog')))
      .pipe(Effect.provide(lockedActors)),
  );
  expect(unauthCatalog.status).toBe(200);
  const unauthCatalogJson = (await HttpServerResponse.toWeb(unauthCatalog).json()) as {
    ingredients: unknown[];
    pantrySnapshot: unknown[];
    profilesSnapshot: unknown[];
  };
  expect(unauthCatalogJson.ingredients.length).toBeGreaterThanOrEqual(170);
  expect(unauthCatalogJson.pantrySnapshot).toEqual([]);
  expect(unauthCatalogJson.profilesSnapshot).toEqual([]);

  const unauthParse = await Effect.runPromise(
    FondRoutes.fondParsePantryRouteHandler
      .handle(
        HttpServerRequest.fromWeb(
          new Request('http://api.test/api/fond/pantry/parse', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ text: 'eggs' }),
          }),
        ),
      )
      .pipe(Effect.provide(lockedActors)),
  );
  expect(unauthParse.status).toBe(401);

  const unauthCalendar = await Effect.runPromise(
    FondRoutes.fondCalendarRouteHandler
      .handle(HttpServerRequest.fromWeb(new Request('http://api.test/api/fond/calendar.ics')))
      .pipe(Effect.provide(publicActors)),
  );
  expect(unauthCalendar.status).toBe(401);

  const badOrigin = await Effect.runPromise(
    FondRoutes.fondParsePantryRouteHandler
      .handle(
        HttpServerRequest.fromWeb(
          new Request('http://api.test/api/fond/pantry/parse', {
            method: 'POST',
            headers: { 'content-type': 'application/json', origin: 'https://evil.example' },
            body: JSON.stringify({ text: 'eggs' }),
          }),
        ),
      )
      .pipe(Effect.provide(ActorsDev)),
  );
  expect(badOrigin.status).toBe(403);

  const nonJson = await Effect.runPromise(
    FondRoutes.fondParsePantryRouteHandler
      .handle(
        HttpServerRequest.fromWeb(
          new Request('http://api.test/api/fond/pantry/parse', {
            method: 'POST',
            headers: { 'content-type': 'text/plain' },
            body: 'eggs',
          }),
        ),
      )
      .pipe(Effect.provide(ActorsDev)),
  );
  expect(nonJson.status).toBe(415);
});
