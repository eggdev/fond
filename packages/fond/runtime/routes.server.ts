import * as Contract from '@repo/fond/contract/fond';
import * as RepoProfile from '@repo/fond/repo/household-profile';
import * as RepoPantry from '@repo/fond/repo/pantry-item';
import * as FondFiles from '@repo/fond/runtime/fond-files.server';
import * as Catalog from '@repo/fond/service/catalog';
import * as Matcher from '@repo/fond/service/pantry-matcher';
import { Actors } from '@repo/identity/service/actors';
import type { SqlDatabase } from '@repo/sync/service/database';
import * as Routes from '@repo/sync/service/routes';
import { commitAsSystem } from '@repo/sync/service/system-write';
import type { Change } from '@repo/sync/types/protocol';
import { Clock, Effect, Exit, Option } from 'effect';
import { HttpServerResponse } from 'effect/http';
import type { HttpServerRequest } from 'effect/http';

const DEFAULT_ORGANIZATION_ID = 'org-dev';

export function resolveOrganizationId(
  request: HttpServerRequest.HttpServerRequest,
): Effect.Effect<Option.Option<string>> {
  return Effect.gen(function* () {
    const maybeActors = yield* Effect.serviceOption(Actors);
    if (Option.isSome(maybeActors) && maybeActors.value.access !== 'public') {
      const resolved = yield* Effect.exit(maybeActors.value.fromHeaders(request.headers));
      return Exit.isSuccess(resolved) ? Option.some(resolved.value.organizationId) : Option.none();
    }
    const headerOrg = request.headers['x-dev-organization-id'];
    return Option.some(
      typeof headerOrg === 'string' && headerOrg.trim().length > 0
        ? headerOrg.trim()
        : DEFAULT_ORGANIZATION_ID,
    );
  });
}

function seedLotRecord(
  lot: Catalog.FondPantrySnapshotLot,
  spaceId: string,
  catalog: Catalog.FondCatalogPayload,
  nowIso: string,
): Contract.PantryItem {
  const ingredientById = new Map(catalog.ingredients.map((item) => [item.id, item]));
  const parsed = Catalog.parsePantryLines(lot.raw, catalog.ingredients, catalog.concepts)[0];
  const declaredIngredient = ingredientById.get(lot.item);
  const verifiedMatch =
    parsed !== undefined && parsed.matchStatus === 'verified' && parsed.itemId === lot.item;

  if (verifiedMatch && declaredIngredient) {
    return {
      id: `seed:lot-${lot.id}`,
      spaceId,
      itemId: declaredIngredient.id,
      displayName: declaredIngredient.name,
      rawInput: lot.raw,
      storage: lot.storage,
      amount: lot.amount,
      unit: declaredIngredient.unit,
      level: 'full',
      matchStatus: 'verified',
      suggestedItemId: null,
      suggestedName: null,
      confidence: parsed.confidence ?? 1,
      addedBy: 'seed',
      useBy: lot.use_by,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  return {
    id: `seed:lot-${lot.id}`,
    spaceId,
    itemId: `custom:${Matcher.slugify(lot.raw)}`,
    displayName: Matcher.formatDisplayName(lot.raw),
    rawInput: lot.raw,
    storage: lot.storage,
    amount: lot.amount,
    unit: declaredIngredient?.unit ?? parsed?.unit ?? 'each',
    level: 'full',
    matchStatus: 'needs-review',
    suggestedItemId: declaredIngredient?.id ?? parsed?.suggestedItemId ?? lot.item,
    suggestedName: declaredIngredient?.name ?? parsed?.suggestedName ?? lot.item,
    confidence: parsed?.confidence ?? 0.6,
    addedBy: 'seed',
    useBy: lot.use_by,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function seedProfileRecord(
  profile: Catalog.FondProfileSnapshot,
  index: number,
  spaceId: string,
  nowIso: string,
): Contract.HouseholdProfile {
  return {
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
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function writeSeedData(
  db: SqlDatabase,
  organizationId: string,
  spaceId: string,
  catalog: Catalog.FondCatalogPayload,
  nowIso: string,
) {
  return Effect.gen(function* () {
    const changes: Change[] = [];
    let seededPantry = 0;
    let seededProfiles = 0;

    for (const lot of catalog.pantrySnapshot) {
      const lotId = `seed:lot-${lot.id}`;
      const existing = yield* RepoPantry.findPantryItem(db, organizationId, lotId);
      if (existing) {
        continue;
      }
      const record = seedLotRecord(lot, spaceId, catalog, nowIso);
      const stored = yield* RepoPantry.insertPantryItem(
        db,
        RepoPantry.toRow(record, organizationId),
      );
      changes.push(RepoPantry.toChange(stored));
      seededPantry += 1;
    }

    for (const [index, profile] of catalog.profilesSnapshot.entries()) {
      const existing = yield* RepoProfile.findHouseholdProfile(db, organizationId, profile.id);
      if (existing) {
        continue;
      }
      const record = seedProfileRecord(profile, index, spaceId, nowIso);
      const stored = yield* RepoProfile.upsertHouseholdProfile(
        db,
        RepoProfile.toRow(record, organizationId),
      );
      changes.push(RepoProfile.toChange(stored));
      seededProfiles += 1;
    }

    return { changes, seededPantry, seededProfiles };
  });
}

export const fondCatalogRouteHandler = Routes.defineRoute(Contract.fondCatalogRoute, () =>
  FondFiles.loadFondCatalog().pipe(Effect.map((catalog) => HttpServerResponse.jsonUnsafe(catalog))),
);

export const fondParsePantryRouteHandler = Routes.defineRoute(
  Contract.fondParsePantryRoute,
  (request) =>
    Effect.gen(function* () {
      const rawBody = yield* request.text;
      const body = Routes.bodyOf(Contract.fondParsePantryRoute, rawBody);
      if (body === undefined) {
        return HttpServerResponse.text('The body must include non-empty text.', { status: 400 });
      }
      const catalog = yield* FondFiles.loadFondCatalog();
      const items = Catalog.parsePantryLines(body.text, catalog.ingredients, catalog.concepts);
      return HttpServerResponse.jsonUnsafe({ items });
    }),
);

export const fondSeedRouteHandler = Routes.defineRoute(Contract.fondSeedRoute, (request) =>
  Effect.gen(function* () {
    const rawBody = yield* request.text;
    const body = Routes.bodyOf(Contract.fondSeedRoute, rawBody);
    if (body === undefined) {
      return HttpServerResponse.text('The body must include spaceId.', { status: 400 });
    }
    const maybeOrganizationId = yield* resolveOrganizationId(request);
    if (Option.isNone(maybeOrganizationId)) {
      return HttpServerResponse.jsonUnsafe({ error: 'Sign in required.' }, { status: 401 });
    }
    const organizationId = maybeOrganizationId.value;
    const catalog = yield* FondFiles.loadFondCatalog();
    const nowIso = new Date(yield* Clock.currentTimeMillis).toISOString();
    const counts = { seededPantry: 0, seededProfiles: 0 };
    const syncId = yield* commitAsSystem(organizationId, `fond:seed:${body.spaceId}`, (db) =>
      writeSeedData(db, organizationId, body.spaceId, catalog, nowIso).pipe(
        Effect.map(({ changes, seededPantry, seededProfiles }) => {
          counts.seededPantry = seededPantry;
          counts.seededProfiles = seededProfiles;
          return changes;
        }),
      ),
    );
    return HttpServerResponse.jsonUnsafe({ syncId, ...counts });
  }),
);

export const fondCalendarRouteHandler = Routes.defineRoute(Contract.fondCalendarRoute, () =>
  FondFiles.loadFondCalendarIcs().pipe(
    Effect.map((ics) =>
      HttpServerResponse.text(ics, {
        contentType: 'text/calendar; charset=utf-8',
      }),
    ),
  ),
);
