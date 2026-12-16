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
import * as Sanitize from '@repo/fond/service/fond-vision-sanitize.server';
import * as FondVision from '@repo/fond/service/fond-vision.server';
import type { NeonAgentError } from '@repo/fond/service/neon-agent.server';
import { Database } from '@repo/sync/service/database';
import * as Routes from '@repo/sync/service/routes';
import { commitAsSystem } from '@repo/sync/service/system-write';
import type { Change } from '@repo/sync/types/protocol';
import { Clock, Effect, Option, Schema } from 'effect';
import { SecureRandom } from 'effect/crypto';
import { HttpServerResponse } from 'effect/http';

const MAX_IMAGE_BASE64_CHARS = 8_000_000;
const MAX_NOTE_CHARS = 2000;
const MAX_CHAT_MESSAGES = 50;
const MAX_MESSAGE_CHARS = 4000;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/u;
const SAFE_NEON_ERROR = 'The nutrition assistant is temporarily unavailable. Please try again.';

const MealSlotSchema = Schema.Literals(['breakfast', 'lunch', 'dinner', 'snack']);
const ImageMimeTypeSchema = Schema.Literals(Sanitize.ALLOWED_IMAGE_MIME_TYPES);
const BoundedImageSchema = Schema.String.check(Schema.isMaxLength(MAX_IMAGE_BASE64_CHARS));
const BoundedNoteSchema = Schema.String.check(Schema.isMaxLength(MAX_NOTE_CHARS));
const BoundedMessageSchema = Schema.String.check(Schema.isMaxLength(MAX_MESSAGE_CHARS));

const ParseMealPhotoBodySchema = Schema.Struct({
  spaceId: Schema.optionalKey(Schema.String),
  profileId: Schema.optionalKey(Schema.String),
  date: Schema.optionalKey(Schema.String),
  mealSlot: Schema.optionalKey(MealSlotSchema),
  note: Schema.optionalKey(BoundedNoteSchema),
  imageBase64: Schema.optionalKey(BoundedImageSchema),
  mimeType: Schema.optionalKey(ImageMimeTypeSchema),
  autoSave: Schema.optionalKey(Schema.Boolean),
});

const ParseReceiptPhotoBodySchema = Schema.Struct({
  spaceId: Schema.optionalKey(Schema.String),
  addedBy: Schema.optionalKey(Schema.String),
  note: Schema.optionalKey(BoundedNoteSchema),
  imageBase64: Schema.optionalKey(BoundedImageSchema),
  mimeType: Schema.optionalKey(ImageMimeTypeSchema),
  autoSave: Schema.optionalKey(Schema.Boolean),
});

const AgentChatBodySchema = Schema.Struct({
  spaceId: Schema.String,
  profileId: Schema.optionalKey(Schema.String),
  date: Schema.optionalKey(Schema.String),
  messages: Schema.Array(
    Schema.Struct({
      role: Schema.Literals(['user', 'assistant']),
      content: BoundedMessageSchema,
    }),
  ).check(Schema.isMaxLength(MAX_CHAT_MESSAGES)),
  imageBase64: Schema.optionalKey(BoundedImageSchema),
  mimeType: Schema.optionalKey(ImageMimeTypeSchema),
});

function isValidIsoDate(raw: string): boolean {
  if (!ISO_DATE_PATTERN.test(raw)) {
    return false;
  }
  const parsed = new Date(`${raw}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === raw;
}

function resolveValidatedDate(
  raw: string | undefined,
  fallbackIsoDate: string,
): { readonly ok: true; readonly date: string } | { readonly ok: false } {
  if (raw === undefined) {
    return { ok: true, date: fallbackIsoDate };
  }
  const trimmed = raw.trim();
  if (!isValidIsoDate(trimmed)) {
    return { ok: false };
  }
  return { ok: true, date: trimmed };
}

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
  routeLabel: string,
  effect: Effect.Effect<A, NeonAgentError>,
): Effect.Effect<
  { readonly ok: true; readonly value: A } | { readonly ok: false; readonly error: string }
> {
  return effect.pipe(
    Effect.map((value) => ({ ok: true as const, value })),
    Effect.catchTag('NeonAgentError', (failure) =>
      Effect.logWarning(`Neon agent failed on ${routeLabel}`).pipe(
        Effect.annotateLogs({ route: routeLabel, reason: failure.reason }),
        Effect.as({ ok: false as const, error: SAFE_NEON_ERROR }),
      ),
    ),
  );
}

export const fondParseMealPhotoRouteHandler = Routes.defineRoute(
  Contract.fondParseMealPhotoRoute,
  (request) =>
    Effect.gen(function* () {
      const guardFailure = yield* FondRoutes.checkMutatingJsonRequest(request);
      if (guardFailure !== null) {
        return guardFailure;
      }
      const maybeActor = yield* FondRoutes.resolveActor(request);
      if (Option.isNone(maybeActor)) {
        return HttpServerResponse.jsonUnsafe({ error: 'Sign in required.' }, { status: 401 });
      }
      const bodyResult = yield* FondRoutes.readBoundedRequestText(request);
      if (!bodyResult.ok) {
        return bodyResult.response;
      }
      const decoded = decodeJsonBody(bodyResult.text, ParseMealPhotoBodySchema);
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
      const nowIso = new Date(yield* Clock.currentTimeMillis).toISOString();
      const validatedDate = resolveValidatedDate(body.date, nowIso.slice(0, 10));
      if (!validatedDate.ok) {
        return HttpServerResponse.jsonUnsafe(
          { error: 'Invalid date format. Expected YYYY-MM-DD.' },
          { status: 400 },
        );
      }
      const actor = maybeActor.value;
      const spaceId = body.spaceId?.trim() ?? '';
      if (spaceId.length > 0) {
        const denied = yield* FondRoutes.requireSpaceAccess(actor, spaceId);
        if (denied !== null) {
          return denied;
        }
      }

      const parsedResult = yield* captureNeon(
        '/api/fond/photo/meal',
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

      const { organizationId } = actor;
      let savedMealId: string | null = null;
      if (body.autoSave === true && spaceId.length > 0 && hasText(body.profileId)) {
        const mealId = `meal-${SecureRandom.uuidV4Unsafe()}`;
        const record: Contract.MealLog = {
          id: mealId,
          spaceId,
          profileId: body.profileId?.trim() ?? '',
          date: validatedDate.date,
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
      const guardFailure = yield* FondRoutes.checkMutatingJsonRequest(request);
      if (guardFailure !== null) {
        return guardFailure;
      }
      const maybeActor = yield* FondRoutes.resolveActor(request);
      if (Option.isNone(maybeActor)) {
        return HttpServerResponse.jsonUnsafe({ error: 'Sign in required.' }, { status: 401 });
      }
      const bodyResult = yield* FondRoutes.readBoundedRequestText(request);
      if (!bodyResult.ok) {
        return bodyResult.response;
      }
      const decoded = decodeJsonBody(bodyResult.text, ParseReceiptPhotoBodySchema);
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
      const actor = maybeActor.value;
      const spaceId = body.spaceId?.trim() ?? '';
      if (spaceId.length > 0) {
        const denied = yield* FondRoutes.requireSpaceAccess(actor, spaceId);
        if (denied !== null) {
          return denied;
        }
      }

      const catalog = yield* FondFiles.loadFondCatalog();
      const parsedResult = yield* captureNeon(
        '/api/fond/photo/receipt',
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

      const { organizationId } = actor;
      let savedCount = 0;
      if (body.autoSave === true && spaceId.length > 0 && parsed.items.length > 0) {
        const nowIso = new Date(yield* Clock.currentTimeMillis).toISOString();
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
      const guardFailure = yield* FondRoutes.checkMutatingJsonRequest(request);
      if (guardFailure !== null) {
        return guardFailure;
      }
      const maybeActor = yield* FondRoutes.resolveActor(request);
      if (Option.isNone(maybeActor)) {
        return HttpServerResponse.jsonUnsafe({ error: 'Sign in required.' }, { status: 401 });
      }
      const bodyResult = yield* FondRoutes.readBoundedRequestText(request);
      if (!bodyResult.ok) {
        return bodyResult.response;
      }
      const decoded = decodeJsonBody(bodyResult.text, AgentChatBodySchema);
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
      const nowIso = new Date(yield* Clock.currentTimeMillis).toISOString();
      const validatedDate = resolveValidatedDate(body.date, nowIso.slice(0, 10));
      if (!validatedDate.ok) {
        return HttpServerResponse.jsonUnsafe(
          { error: 'Invalid date format. Expected YYYY-MM-DD.' },
          { status: 400 },
        );
      }
      const actor = maybeActor.value;
      const denied = yield* FondRoutes.requireSpaceAccess(actor, spaceId);
      if (denied !== null) {
        return denied;
      }

      const { organizationId } = actor;
      const { date } = validatedDate;
      const db = yield* Database;

      const [profilesRows, pantryRows, mealsRows, checkinsRows, votesRows, shoppingRows, catalog] =
        yield* Effect.all([
          RepoProfile.listHouseholdProfiles(db, organizationId, spaceId),
          RepoPantry.listPantryItems(db, organizationId, spaceId),
          RepoMealLog.listMealLogs(db, organizationId, spaceId),
          RepoCheckin.listDailyCheckins(db, organizationId, spaceId),
          RepoMealVote.listMealVotes(db, organizationId, spaceId),
          RepoShopping.listShoppingItems(db, organizationId, spaceId),
          FondFiles.loadFondCatalog(),
        ]);

      const profiles = profilesRows.map(RepoProfile.toRecord);
      const pantryItems = pantryRows.map(RepoPantry.toRecord);
      const mealLogs = mealsRows.map(RepoMealLog.toRecord);
      const checkins = checkinsRows.map(RepoCheckin.toRecord);
      const mealVotes = votesRows.map(RepoMealVote.toRecord);
      const shoppingList = shoppingRows.map(RepoShopping.toRecord);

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
        '/api/fond/agent/chat',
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
