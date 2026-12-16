import type * as Contract from '@repo/fond/contract/fond';
import * as RepoCheckin from '@repo/fond/repo/daily-checkin';
import * as RepoMealLog from '@repo/fond/repo/meal-log';
import * as RepoMealVote from '@repo/fond/repo/meal-vote';
import * as RepoPantry from '@repo/fond/repo/pantry-item';
import type { ShoppingListItemRow } from '@repo/fond/repo/schema';
import * as RepoShopping from '@repo/fond/repo/shopping-list';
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

function findMatchingShoppingItem(
  items: ReadonlyArray<ShoppingListItemRow>,
  targetName: string,
  desiredChecked: boolean,
): ShoppingListItemRow | undefined {
  const needle = targetName.trim().toLowerCase();
  if (needle.length === 0) {
    return undefined;
  }
  const exact = items.filter((item) => item.name.trim().toLowerCase() === needle);
  if (exact.length > 0) {
    return exact.find((item) => item.checked !== desiredChecked) ?? exact[0];
  }
  const partial = items.filter((item) => {
    const normalized = item.name.trim().toLowerCase();
    return normalized.includes(needle) || needle.includes(normalized);
  });
  return partial.find((item) => item.checked !== desiredChecked) ?? partial[0];
}

function pickSpaceOwned<T extends { readonly spaceId: string }>(
  scoped: T | undefined,
  legacy: T | undefined,
  spaceId: string,
): T | undefined {
  if (scoped && scoped.spaceId === spaceId) {
    return scoped;
  }
  if (legacy && legacy.spaceId === spaceId) {
    return legacy;
  }
  return undefined;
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
              const scopedId = `${params.spaceId}:${params.profileId}:${params.date}`;
              const legacyId = `${params.profileId}:${params.date}`;
              const scopedExisting = yield* RepoCheckin.findDailyCheckin(
                params.db,
                params.organizationId,
                scopedId,
              );
              const legacyExisting =
                scopedExisting === undefined
                  ? yield* RepoCheckin.findDailyCheckin(params.db, params.organizationId, legacyId)
                  : undefined;
              const existing = pickSpaceOwned(scopedExisting, legacyExisting, params.spaceId);
              const checkinId = existing ? existing.id : scopedId;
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
                spaceId: params.spaceId,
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
              const scopedId = `${params.spaceId}:${weekOf}:${params.profileId}:${act.recipeId}`;
              const legacyId = `${weekOf}:${params.profileId}:${act.recipeId}`;
              const scopedExisting = yield* RepoMealVote.findMealVote(
                params.db,
                params.organizationId,
                scopedId,
              );
              const legacyExisting =
                scopedExisting === undefined
                  ? yield* RepoMealVote.findMealVote(params.db, params.organizationId, legacyId)
                  : undefined;
              const existingVote = pickSpaceOwned(scopedExisting, legacyExisting, params.spaceId);
              const voteId = existingVote ? existingVote.id : scopedId;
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
          add_shopping_items: (act) =>
            Effect.gen(function* () {
              const existing = yield* RepoShopping.listShoppingItems(
                params.db,
                params.organizationId,
                params.spaceId,
              );
              const openNames = new Set(
                existing
                  .filter((item) => !item.checked)
                  .map((item) => item.name.trim().toLowerCase()),
              );
              const addedNames: string[] = [];
              for (const item of act.items) {
                const key = item.name.trim().toLowerCase();
                if (key.length === 0 || openNames.has(key)) {
                  continue;
                }
                openNames.add(key);
                const record: Contract.ShoppingListItem = {
                  id: `shop-${SecureRandom.uuidV4Unsafe()}`,
                  spaceId: params.spaceId,
                  name: item.name,
                  quantity: item.quantity,
                  aisle: item.aisle,
                  checked: false,
                  note: item.note,
                  addedBy: params.profileId,
                  createdAt: params.nowIso,
                  updatedAt: params.nowIso,
                };
                const stored = yield* RepoShopping.insertShoppingItem(
                  params.db,
                  RepoShopping.toRow(record, params.organizationId),
                );
                changes.push(RepoShopping.toChange(stored));
                addedNames.push(item.name);
              }
              if (addedNames.length === 1) {
                executed.push({
                  kind: 'add_shopping_items',
                  summary: `Added ${addedNames[0]} to shopping list`,
                });
              } else if (addedNames.length > 1) {
                executed.push({
                  kind: 'add_shopping_items',
                  summary: `Added ${addedNames.length} items to shopping list`,
                });
              }
            }),
          toggle_shopping_item: (act) =>
            Effect.gen(function* () {
              const existing = yield* RepoShopping.listShoppingItems(
                params.db,
                params.organizationId,
                params.spaceId,
              );
              const match = findMatchingShoppingItem(existing, act.name, act.checked);
              if (!match) {
                return;
              }
              const updated = yield* RepoShopping.updateShoppingItemChecked(
                params.db,
                match,
                act.checked,
                new Date(params.nowIso),
              );
              changes.push(RepoShopping.toChange(updated));
              executed.push({
                kind: 'toggle_shopping_item',
                summary: `${act.checked ? 'Checked off' : 'Unchecked'} ${match.name}`,
              });
            }),
          clear_checked_shopping_items: () =>
            Effect.gen(function* () {
              const existing = yield* RepoShopping.listShoppingItems(
                params.db,
                params.organizationId,
                params.spaceId,
              );
              const checkedItems = existing.filter((item) => item.checked);
              for (const item of checkedItems) {
                const removed = yield* RepoShopping.deleteShoppingItem(params.db, item);
                changes.push(RepoShopping.toDeleteChange(removed));
              }
              if (checkedItems.length > 0) {
                executed.push({
                  kind: 'clear_checked_shopping_items',
                  summary: `Cleared ${checkedItems.length} checked item${checkedItems.length === 1 ? '' : 's'}`,
                });
              }
            }),
        }),
      );
    }

    return { changes, executed };
  });
}
