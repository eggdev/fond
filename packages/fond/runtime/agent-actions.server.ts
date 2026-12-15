import type * as Contract from '@repo/fond/contract/fond';
import * as RepoCheckin from '@repo/fond/repo/daily-checkin';
import * as RepoMealLog from '@repo/fond/repo/meal-log';
import * as RepoMealVote from '@repo/fond/repo/meal-vote';
import * as RepoPantry from '@repo/fond/repo/pantry-item';
import * as Catalog from '@repo/fond/service/catalog';
import type { AgentAction } from '@repo/fond/service/fond-vision-sanitize.server';
import type { SqlDatabase } from '@repo/sync/service/database';
import type { Change } from '@repo/sync/types/protocol';
import { Effect, Match } from 'effect';
import { SecureRandom } from 'effect/crypto';

export type ExecutedAction = {
  readonly kind: AgentAction['kind'];
  readonly summary: string;
};

function mondayOfWeek(dateIso: string): string {
  const parsed = new Date(`${dateIso}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    return dateIso;
  }
  const day = parsed.getUTCDay();
  const diff = day === 0 ? 6 : day - 1;
  const monday = new Date(parsed.getTime() - diff * 86_400_000);
  return monday.toISOString().slice(0, 10);
}

/** Executes structured Neon agent actions inside one SQLite sync transaction. */
export function executeAgentActions(params: {
  readonly db: SqlDatabase;
  readonly organizationId: string;
  readonly spaceId: string;
  readonly profileId: string;
  readonly date: string;
  readonly nowIso: string;
  readonly catalog: Catalog.FondCatalogPayload;
  readonly actions: ReadonlyArray<AgentAction>;
}) {
  return Effect.gen(function* () {
    const changes: Change[] = [];
    const executed: ExecutedAction[] = [];

    for (const action of params.actions) {
      yield* Match.value(action).pipe(
        Match.discriminatorsExhaustive('kind')({
          log_meal: (act) =>
            Effect.gen(function* () {
              const record: Contract.MealLog = {
                id: `meal-${SecureRandom.uuidV4Unsafe()}`,
                spaceId: params.spaceId,
                profileId: params.profileId,
                date: params.date,
                mealSlot: act.mealSlot,
                title: act.title,
                notes: act.notes ?? '',
                kcal: act.kcal,
                proteinG: act.proteinG,
                carbsG: act.carbsG,
                fatG: act.fatG,
                source: 'agent',
                createdAt: params.nowIso,
                updatedAt: params.nowIso,
              };
              const stored = yield* RepoMealLog.insertMealLog(
                params.db,
                RepoMealLog.toRow(record, params.organizationId),
              );
              changes.push(RepoMealLog.toChange(stored));
              executed.push({
                kind: 'log_meal',
                summary: `Logged ${act.title} (${act.kcal} kcal, ${act.proteinG}g P)`,
              });
            }),
          add_pantry_items: (act) =>
            Effect.gen(function* () {
              const parsed = Catalog.parsePantryLines(
                act.lines.join('\n'),
                params.catalog.ingredients,
                params.catalog.concepts,
              );
              for (const item of parsed) {
                const record: Contract.PantryItem = {
                  id: `lot-${SecureRandom.uuidV4Unsafe()}`,
                  spaceId: params.spaceId,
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
                  addedBy: params.profileId,
                  useBy: null,
                  createdAt: params.nowIso,
                  updatedAt: params.nowIso,
                };
                const stored = yield* RepoPantry.insertPantryItem(
                  params.db,
                  RepoPantry.toRow(record, params.organizationId),
                );
                changes.push(RepoPantry.toChange(stored));
              }
              if (parsed.length > 0) {
                executed.push({
                  kind: 'add_pantry_items',
                  summary: `Added ${parsed.length} pantry item${parsed.length === 1 ? '' : 's'}`,
                });
              }
            }),
          toggle_habit: (act) =>
            Effect.gen(function* () {
              const checkinId = `${params.profileId}:${params.date}`;
              const existing = yield* RepoCheckin.findDailyCheckin(
                params.db,
                params.organizationId,
                checkinId,
              );
              const base: Contract.DailyCheckin = existing
                ? RepoCheckin.toRecord(existing)
                : {
                    id: checkinId,
                    spaceId: params.spaceId,
                    profileId: params.profileId,
                    date: params.date,
                    weightLb: null,
                    steps: null,
                    proteinHit: false,
                    kcalHit: false,
                    creatine: false,
                    sleepHours: null,
                    workoutDone: false,
                    zone2Done: false,
                    updatedAt: params.nowIso,
                  };
              const updated: Contract.DailyCheckin = {
                ...base,
                [act.field]: act.value,
                updatedAt: params.nowIso,
              };
              const stored = yield* RepoCheckin.upsertDailyCheckin(
                params.db,
                RepoCheckin.toRow(updated, params.organizationId),
              );
              changes.push(RepoCheckin.toChange(stored));
              executed.push({
                kind: 'toggle_habit',
                summary: `Set ${act.field} to ${act.value ? 'done' : 'off'}`,
              });
            }),
          cast_meal_vote: (act) =>
            Effect.gen(function* () {
              const weekOf = mondayOfWeek(params.date);
              const voteId = `${weekOf}:${params.profileId}:${act.recipeId}`;
              const record: Contract.MealVote = {
                id: voteId,
                spaceId: params.spaceId,
                weekOf,
                profileId: params.profileId,
                recipeId: act.recipeId,
                vote: act.vote,
                updatedAt: params.nowIso,
              };
              const stored = yield* RepoMealVote.upsertMealVote(
                params.db,
                RepoMealVote.toRow(record, params.organizationId),
              );
              changes.push(RepoMealVote.toChange(stored));
              executed.push({
                kind: 'cast_meal_vote',
                summary: `Voted ${act.vote} on ${act.recipeId}`,
              });
            }),
        }),
      );
    }

    return { changes, executed };
  });
}
