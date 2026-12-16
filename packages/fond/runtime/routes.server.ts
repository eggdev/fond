import * as Access from '@repo/access/contract/access';
import * as Contract from '@repo/fond/contract/fond';
import * as RepoProfile from '@repo/fond/repo/household-profile';
import * as RepoPantry from '@repo/fond/repo/pantry-item';
import * as FondFiles from '@repo/fond/runtime/fond-files.server';
import * as Catalog from '@repo/fond/service/catalog';
import * as Matcher from '@repo/fond/service/pantry-matcher';
import { Actors } from '@repo/identity/service/actors';
import type { Actor } from '@repo/identity/types/actor';
import { Database } from '@repo/sync/service/database';
import type { SqlDatabase } from '@repo/sync/service/database';
import * as Routes from '@repo/sync/service/routes';
import { SyncGroups } from '@repo/sync/service/sync-groups';
import { commitAsSystem } from '@repo/sync/service/system-write';
import type { Change } from '@repo/sync/types/protocol';
import * as Tailnet from '@repo/sync/types/tailnet';
import { Clock, Config, Effect, Exit, Option } from 'effect';
import { HttpServerResponse } from 'effect/http';
import type { HttpServerRequest } from 'effect/http';

export const MAX_REQUEST_BODY_BYTES = 8 * 1024 * 1024;
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function parseSyncOrigins(raw: Option.Option<string>): Option.Option<ReadonlyArray<string>> {
  return Option.flatMap(raw, (list) => {
    const parsed = list
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    return parsed.length > 0 ? Option.some(parsed) : Option.none();
  });
}

function isOriginAllowed(
  origin: string,
  allowed: Option.Option<ReadonlyArray<string>>,
  tailnet: string | undefined,
): boolean {
  if (Tailnet.isTailnetOrigin(origin, tailnet)) {
    return true;
  }
  if (Option.isSome(allowed)) {
    return allowed.value.includes(origin);
  }
  if (!URL.canParse(origin)) {
    return false;
  }
  const { hostname } = new URL(origin);
  return LOOPBACK_HOSTS.has(hostname) || hostname.endsWith('.localhost');
}

export function resolveActor(
  request: HttpServerRequest.HttpServerRequest,
): Effect.Effect<Option.Option<Actor>, never, Actors> {
  return Effect.gen(function* () {
    const actors = yield* Actors;
    if (actors.access === 'public') {
      return Option.none();
    }
    const resolved = yield* Effect.exit(actors.fromHeaders(request.headers));
    return Exit.isSuccess(resolved) ? Option.some(resolved.value) : Option.none();
  });
}

export function checkMutatingJsonRequest(
  request: HttpServerRequest.HttpServerRequest,
): Effect.Effect<HttpServerResponse.HttpServerResponse | null, unknown> {
  return Effect.gen(function* () {
    const { origin } = request.headers;
    if (origin !== undefined) {
      const allowed = parseSyncOrigins(yield* Config.option(Config.String('SYNC_ORIGINS')));
      const environment = yield* Config.String('APP_ENV').pipe(Config.withDefault('production'));
      const dnsName = yield* Config.String('DEV_TAILNET_HOST').pipe(Config.withDefault(''));
      const tailnet = environment === 'development' ? Tailnet.tailnetHost(dnsName) : undefined;
      if (!isOriginAllowed(origin, allowed, tailnet)) {
        return HttpServerResponse.jsonUnsafe({ error: 'Origin not allowed.' }, { status: 403 });
      }
    }
    const contentType = (request.headers['content-type'] ?? '').toLowerCase();
    if (!contentType.startsWith('application/json')) {
      return HttpServerResponse.jsonUnsafe(
        { error: 'Content-Type must be application/json.' },
        { status: 415 },
      );
    }
    const contentLengthHeader = request.headers['content-length'];
    if (contentLengthHeader !== undefined) {
      const contentLength = Number(contentLengthHeader);
      if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BODY_BYTES) {
        return HttpServerResponse.jsonUnsafe({ error: 'Request body too large.' }, { status: 413 });
      }
    }
    return null;
  });
}

export function readBoundedRequestText(
  request: HttpServerRequest.HttpServerRequest,
): Effect.Effect<
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly response: HttpServerResponse.HttpServerResponse },
  unknown
> {
  return Effect.gen(function* () {
    const contentLengthHeader = request.headers['content-length'];
    if (contentLengthHeader !== undefined) {
      const contentLength = Number(contentLengthHeader);
      if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BODY_BYTES) {
        return {
          ok: false as const,
          response: HttpServerResponse.jsonUnsafe(
            { error: 'Request body too large.' },
            { status: 413 },
          ),
        };
      }
    }
    const text = yield* request.text;
    if (Buffer.byteLength(text, 'utf-8') > MAX_REQUEST_BODY_BYTES) {
      return {
        ok: false as const,
        response: HttpServerResponse.jsonUnsafe(
          { error: 'Request body too large.' },
          { status: 413 },
        ),
      };
    }
    return { ok: true as const, text };
  });
}

export function requireSpaceAccess(
  actor: Actor,
  spaceId: string,
): Effect.Effect<HttpServerResponse.HttpServerResponse | null, unknown, Database | SyncGroups> {
  return Effect.gen(function* () {
    const db = yield* Database;
    const syncGroups = yield* SyncGroups;
    const allowed = yield* syncGroups.canUse(db, actor, Access.spaceGroup.of(spaceId));
    return allowed
      ? null
      : HttpServerResponse.jsonUnsafe({ error: 'Access to space denied.' }, { status: 403 });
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

export const fondCatalogRouteHandler = Routes.defineRoute(Contract.fondCatalogRoute, (request) =>
  Effect.gen(function* () {
    const maybeActor = yield* resolveActor(request);
    const catalog = yield* FondFiles.loadFondCatalog();
    if (Option.isNone(maybeActor)) {
      return HttpServerResponse.jsonUnsafe({
        ...catalog,
        pantrySnapshot: [],
        profilesSnapshot: [],
      });
    }
    return HttpServerResponse.jsonUnsafe(catalog);
  }),
);

export const fondParsePantryRouteHandler = Routes.defineRoute(
  Contract.fondParsePantryRoute,
  (request) =>
    Effect.gen(function* () {
      const guardFailure = yield* checkMutatingJsonRequest(request);
      if (guardFailure !== null) {
        return guardFailure;
      }
      const maybeActor = yield* resolveActor(request);
      if (Option.isNone(maybeActor)) {
        return HttpServerResponse.jsonUnsafe({ error: 'Sign in required.' }, { status: 401 });
      }
      const bodyResult = yield* readBoundedRequestText(request);
      if (!bodyResult.ok) {
        return bodyResult.response;
      }
      const body = Routes.bodyOf(Contract.fondParsePantryRoute, bodyResult.text);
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
    const guardFailure = yield* checkMutatingJsonRequest(request);
    if (guardFailure !== null) {
      return guardFailure;
    }
    const maybeActor = yield* resolveActor(request);
    if (Option.isNone(maybeActor)) {
      return HttpServerResponse.jsonUnsafe({ error: 'Sign in required.' }, { status: 401 });
    }
    const bodyResult = yield* readBoundedRequestText(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }
    const body = Routes.bodyOf(Contract.fondSeedRoute, bodyResult.text);
    const spaceId = body?.spaceId.trim() ?? '';
    if (body === undefined || spaceId.length === 0) {
      return HttpServerResponse.text('The body must include spaceId.', { status: 400 });
    }
    const actor = maybeActor.value;
    const denied = yield* requireSpaceAccess(actor, spaceId);
    if (denied !== null) {
      return denied;
    }
    const { organizationId } = actor;
    const catalog = yield* FondFiles.loadFondCatalog();
    const nowIso = new Date(yield* Clock.currentTimeMillis).toISOString();
    const counts = { seededPantry: 0, seededProfiles: 0 };
    const syncId = yield* commitAsSystem(organizationId, `fond:seed:${spaceId}`, (db) =>
      writeSeedData(db, organizationId, spaceId, catalog, nowIso).pipe(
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

export const fondCalendarRouteHandler = Routes.defineRoute(Contract.fondCalendarRoute, (request) =>
  Effect.gen(function* () {
    const maybeActor = yield* resolveActor(request);
    if (Option.isNone(maybeActor)) {
      return HttpServerResponse.jsonUnsafe({ error: 'Sign in required.' }, { status: 401 });
    }
    const ics = yield* FondFiles.loadFondCalendarIcs();
    return HttpServerResponse.text(ics, {
      contentType: 'text/calendar; charset=utf-8',
    });
  }),
);
