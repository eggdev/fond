import * as Contract from '@repo/fond/contract/fond';
import * as RepoCheckin from '@repo/fond/repo/daily-checkin';
import * as RepoProfile from '@repo/fond/repo/household-profile';
import * as RepoMealLog from '@repo/fond/repo/meal-log';
import * as RepoMealVote from '@repo/fond/repo/meal-vote';
import * as RepoPantry from '@repo/fond/repo/pantry-item';
import * as RepoShopping from '@repo/fond/repo/shopping-list';
import * as AgentActions from '@repo/fond/runtime/agent-actions.server';
import type { ExecutedAction } from '@repo/fond/runtime/agent-actions.server';
import * as FondFiles from '@repo/fond/runtime/fond-files.server';
import * as FondRoutes from '@repo/fond/runtime/routes.server';
import * as FondVision from '@repo/fond/service/fond-vision.server';
import type { NeonAgentError } from '@repo/fond/service/neon-agent.server';
import { Database } from '@repo/sync/service/database';
import * as Routes from '@repo/sync/service/routes';
import { commitAsSystem } from '@repo/sync/service/system-write';
import type { Change } from '@repo/sync/types/protocol';
import { Clock, Effect, Option, Schema } from 'effect';
import { SecureRandom } from 'effect/crypto';
import { HttpServerResponse } from 'effect/http';

const MealSlotSchema = Schema.Literals(['breakfast', 'lunch', 'dinner', 'snack']);

const ParseMealPhotoBodySchema = Schema.Struct({
  spaceId: Schema.optionalKey(Schema.String),
  profileId: Schema.optionalKey(Schema.String),
  date: Schema.optionalKey(Schema.String),
  mealSlot: Schema.optionalKey(MealSlotSchema),
  note: Schema.optionalKey(Schema.String),
  imageBase64: Schema.optionalKey(Schema.String),
  mimeType: Schema.optionalKey(Schema.String),
  autoSave: Schema.optionalKey(Schema.Boolean),
});

const ParseReceiptPhotoBodySchema = Schema.Struct({
  spaceId: Schema.optionalKey(Schema.String),
  addedBy: Schema.optionalKey(Schema.String),
  note: Schema.optionalKey(Schema.String),
  imageBase64: Schema.optionalKey(Schema.String),
  mimeType: Schema.optionalKey(Schema.String),
  autoSave: Schema.optionalKey(Schema.Boolean),
});

const AgentChatBodySchema = Schema.Struct({
  spaceId: Schema.String,
  profileId: Schema.optionalKey(Schema.String),
  date: Schema.optionalKey(Schema.String),
  messages: Schema.Array(
    Schema.Struct({
      role: Schema.Literals(['user', 'assistant']),
      content: Schema.String,
    }),
  ),
  imageBase64: Schema.optionalKey(Schema.String),
  mimeType: Schema.optionalKey(Schema.String),
});

function decodeJsonBody<A>(rawText: string, schema: Schema.Codec<A, unknown>): Option.Option<A> {
  try {
    const parsed: unknown = JSON.parse(rawText);
    return Schema.decodeUnknownOption(schema)(parsed);
  } catch {
    return Option.none();
  }
}

function hasText(value: string | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

function captureNeon<A>(
  effect: Effect.Effect<A, NeonAgentError>,
): Effect.Effect<
  { readonly ok: true; readonly value: A } | { readonly ok: false; readonly error: string }
> {
  return effect.pipe(
    Effect.map((value) => ({ ok: true as const, value })),
    Effect.catchTag('NeonAgentError', (failure) =>
      Effect.succeed({ ok: false as const, error: failure.reason }),
    ),
  );
}

export const fondParseMealPhotoRouteHandler = Routes.defineRoute(
  Contract.fondParseMealPhotoRoute,
  (request) =>
    Effect.gen(function* () {
      const maybeOrg = yield* FondRoutes.resolveOrganizationId(request);
      if (Option.isNone(maybeOrg)) {
        return HttpServerResponse.jsonUnsafe({ error: 'Sign in required.' }, { status: 401 });
      }
      const rawBody = yield* request.text;
      const decoded = decodeJsonBody(rawBody, ParseMealPhotoBodySchema);
      if (Option.isNone(decoded)) {
        return HttpServerResponse.jsonUnsafe(
          { error: 'Invalid meal photo request body.' },
          { status: 400 },
        );
      }
      const body = decoded.value;
      if (!hasText(body.imageBase64) && !hasText(body.note)) {
        return HttpServerResponse.jsonUnsafe(
          { error: 'Provide either imageBase64 or a non-empty note.' },
          { status: 400 },
        );
      }

      const parsedResult = yield* captureNeon(
        FondVision.parseMealWithNeon({
          imageBase64: body.imageBase64,
          mimeType: body.mimeType,
          note: body.note,
          mealSlot: body.mealSlot,
        }),
      );
      if (!parsedResult.ok) {
        return HttpServerResponse.jsonUnsafe({ error: parsedResult.error }, { status: 502 });
      }
      const parsed = parsedResult.value;

      const organizationId = maybeOrg.value;
      let savedMealId: string | null = null;
      if (body.autoSave === true && hasText(body.spaceId) && hasText(body.profileId)) {
        const nowMs = yield* Clock.currentTimeMillis;
        const nowIso = new Date(nowMs).toISOString();
        const date = hasText(body.date)
          ? (body.date?.trim() ?? nowIso.slice(0, 10))
          : nowIso.slice(0, 10);
        const mealId = `meal-${SecureRandom.uuidV4Unsafe()}`;
        const record: Contract.MealLog = {
          id: mealId,
          spaceId: body.spaceId?.trim() ?? '',
          profileId: body.profileId?.trim() ?? '',
          date,
          mealSlot: parsed.meal.mealSlot,
          title: parsed.meal.title,
          notes: parsed.meal.notes,
          kcal: parsed.meal.kcal,
          proteinG: parsed.meal.proteinG,
          carbsG: parsed.meal.carbsG,
          fatG: parsed.meal.fatG,
          source: hasText(body.imageBase64) ? 'photo' : 'agent',
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        yield* commitAsSystem(organizationId, `fond:photo-meal:${mealId}`, (db) =>
          RepoMealLog.insertMealLog(db, RepoMealLog.toRow(record, organizationId)).pipe(
            Effect.map((stored) => [RepoMealLog.toChange(stored)]),
          ),
        );
        savedMealId = mealId;
      }

      return HttpServerResponse.jsonUnsafe({
        meal: parsed.meal,
        savedMealId,
        runtime: parsed.runtime,
        model: parsed.model,
      });
    }),
);

export const fondParseReceiptPhotoRouteHandler = Routes.defineRoute(
  Contract.fondParseReceiptPhotoRoute,
  (request) =>
    Effect.gen(function* () {
      const maybeOrg = yield* FondRoutes.resolveOrganizationId(request);
      if (Option.isNone(maybeOrg)) {
        return HttpServerResponse.jsonUnsafe({ error: 'Sign in required.' }, { status: 401 });
      }
      const rawBody = yield* request.text;
      const decoded = decodeJsonBody(rawBody, ParseReceiptPhotoBodySchema);
      if (Option.isNone(decoded)) {
        return HttpServerResponse.jsonUnsafe(
          { error: 'Invalid receipt photo request body.' },
          { status: 400 },
        );
      }
      const body = decoded.value;
      if (!hasText(body.imageBase64) && !hasText(body.note)) {
        return HttpServerResponse.jsonUnsafe(
          { error: 'Provide either imageBase64 or a non-empty note.' },
          { status: 400 },
        );
      }

      const catalog = yield* FondFiles.loadFondCatalog();
      const parsedResult = yield* captureNeon(
        FondVision.parseReceiptWithNeon({
          imageBase64: body.imageBase64,
          mimeType: body.mimeType,
          note: body.note,
          ingredients: catalog.ingredients,
          concepts: catalog.concepts,
        }),
      );
      if (!parsedResult.ok) {
        return HttpServerResponse.jsonUnsafe({ error: parsedResult.error }, { status: 502 });
      }
      const parsed = parsedResult.value;

      const organizationId = maybeOrg.value;
      let savedCount = 0;
      if (body.autoSave === true && hasText(body.spaceId) && parsed.items.length > 0) {
        const nowIso = new Date(yield* Clock.currentTimeMillis).toISOString();
        const spaceId = body.spaceId?.trim() ?? '';
        const addedBy = hasText(body.addedBy) ? (body.addedBy?.trim() ?? 'receipt') : 'receipt';
        const batchKey = `fond:photo-receipt:${SecureRandom.uuidV4Unsafe()}`;

        yield* commitAsSystem(organizationId, batchKey, (db) =>
          Effect.gen(function* () {
            const changes: Change[] = [];
            for (const item of parsed.items) {
              const record: Contract.PantryItem = {
                id: `lot-${SecureRandom.uuidV4Unsafe()}`,
                spaceId,
                itemId: item.itemId,
                displayName: item.displayName,
                rawInput: item.rawLine,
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
                createdAt: nowIso,
                updatedAt: nowIso,
              };
              const stored = yield* RepoPantry.insertPantryItem(
                db,
                RepoPantry.toRow(record, organizationId),
              );
              changes.push(RepoPantry.toChange(stored));
              savedCount += 1;
            }
            return changes;
          }),
        );
      }

      return HttpServerResponse.jsonUnsafe({
        store: parsed.store,
        items: parsed.items,
        savedCount,
        runtime: parsed.runtime,
        model: parsed.model,
      });
    }),
);

export const fondAgentChatRouteHandler = Routes.defineRoute(
  Contract.fondAgentChatRoute,
  (request) =>
    Effect.gen(function* () {
      const maybeOrg = yield* FondRoutes.resolveOrganizationId(request);
      if (Option.isNone(maybeOrg)) {
        return HttpServerResponse.jsonUnsafe({ error: 'Sign in required.' }, { status: 401 });
      }
      const rawBody = yield* request.text;
      const decoded = decodeJsonBody(rawBody, AgentChatBodySchema);
      if (Option.isNone(decoded)) {
        return HttpServerResponse.jsonUnsafe(
          { error: 'Invalid agent chat request body.' },
          { status: 400 },
        );
      }
      const body = decoded.value;
      const spaceId = body.spaceId.trim();
      if (spaceId.length === 0 || body.messages.length === 0) {
        return HttpServerResponse.jsonUnsafe(
          { error: 'spaceId and at least one message are required.' },
          { status: 400 },
        );
      }

      const organizationId = maybeOrg.value;
      const db = yield* Database;
      const nowIso = new Date(yield* Clock.currentTimeMillis).toISOString();
      const date = hasText(body.date)
        ? (body.date?.trim() ?? nowIso.slice(0, 10))
        : nowIso.slice(0, 10);

      const [profilesAll, pantryAll, mealsAll, checkinsAll, votesAll, shoppingAll, catalog] =
        yield* Effect.all([
          RepoProfile.listHouseholdProfiles(db, organizationId),
          RepoPantry.listPantryItems(db, organizationId),
          RepoMealLog.listMealLogs(db, organizationId),
          RepoCheckin.listDailyCheckins(db, organizationId),
          RepoMealVote.listMealVotes(db, organizationId),
          RepoShopping.listShoppingItems(db, organizationId, spaceId),
          FondFiles.loadFondCatalog(),
        ]);

      const profiles = profilesAll.filter((p) => p.spaceId === spaceId).map(RepoProfile.toRecord);
      const pantryItems = pantryAll.filter((p) => p.spaceId === spaceId).map(RepoPantry.toRecord);
      const mealLogs = mealsAll.filter((m) => m.spaceId === spaceId).map(RepoMealLog.toRecord);
      const checkins = checkinsAll.filter((c) => c.spaceId === spaceId).map(RepoCheckin.toRecord);
      const mealVotes = votesAll.filter((v) => v.spaceId === spaceId).map(RepoMealVote.toRecord);
      const shoppingList = shoppingAll.map(RepoShopping.toRecord);

      const activeProfile =
        (body.profileId ? profiles.find((p) => p.id === body.profileId) : undefined) ??
        profiles[0] ??
        null;
      const activeProfileId = body.profileId?.trim() || activeProfile?.id || 'household';
      const todayMeals = mealLogs.filter(
        (m) => m.date === date && (!activeProfile || m.profileId === activeProfile.id),
      );
      const todayCheckin =
        checkins.find((c) => c.date === date && c.profileId === activeProfileId) ?? null;

      const turnResult = yield* captureNeon(
        FondVision.runFondAgentTurn({
          messages: body.messages,
          imageBase64: body.imageBase64,
          mimeType: body.mimeType,
          context: {
            date,
            activeProfile,
            profiles,
            todayMeals,
            todayCheckin,
            pantryItems,
            shoppingList,
            mealVotes,
            recipes: catalog.recipes,
          },
        }),
      );
      if (!turnResult.ok) {
        return HttpServerResponse.jsonUnsafe({ error: turnResult.error }, { status: 502 });
      }
      const turn = turnResult.value;

      let executedActions: ReadonlyArray<ExecutedAction> = [];
      if (turn.actions.length > 0) {
        const turnKey = `fond:agent-chat:${SecureRandom.uuidV4Unsafe()}`;
        yield* commitAsSystem(organizationId, turnKey, (txDb) =>
          AgentActions.executeAgentActions({
            db: txDb,
            organizationId,
            spaceId,
            profileId: activeProfileId,
            date,
            nowIso,
            catalog,
            actions: turn.actions,
          }).pipe(
            Effect.map(({ changes, executed }) => {
              executedActions = executed;
              return changes;
            }),
          ),
        );
      }

      return HttpServerResponse.jsonUnsafe({
        reply: turn.reply,
        executedActions,
        model: turn.model,
        runtime: turn.runtime,
      });
    }),
);
