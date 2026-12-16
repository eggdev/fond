import * as Messages from '@features/fond/model/fond-messages';
import * as UndoSchemas from '@features/fond/model/fond-undo-schemas';
import * as Contract from '@repo/fond/contract/fond';
import * as PersonalContract from '@repo/fond/contract/personal';
import * as Client from '@repo/sync/ui/client';
import { Effect, Match, Schema } from 'effect';
import { Command } from 'effect/ui';

export const FondMutationAction = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal('confirm-match'),
    id: Schema.String,
    itemId: Schema.String,
    displayName: Schema.String,
  }),
  Schema.Struct({
    kind: Schema.Literal('keep-custom'),
    id: Schema.String,
  }),
  Schema.Struct({
    kind: Schema.Literal('set-level'),
    id: Schema.String,
    level: Messages.PantryLevelSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal('update-pantry-item'),
    id: Schema.String,
    displayName: Schema.String,
    amount: Schema.Number,
    unit: Schema.String,
    storage: Messages.PantryStorageSchema,
    level: Messages.PantryLevelSchema,
    useBy: Schema.NullOr(Schema.String),
  }),
  Schema.Struct({
    kind: Schema.Literal('remove-pantry'),
    id: Schema.String,
  }),
  Schema.Struct({
    kind: Schema.Literal('save-checkin'),
    id: Schema.String,
    spaceId: Schema.String,
    profileId: Schema.String,
    date: Schema.String,
    weightLb: Schema.NullOr(Schema.Number),
    steps: Schema.NullOr(Schema.Number),
    proteinHit: Schema.Boolean,
    kcalHit: Schema.Boolean,
    creatine: Schema.Boolean,
    sleepHours: Schema.NullOr(Schema.Number),
    workoutDone: Schema.Boolean,
    zone2Done: Schema.Boolean,
  }),
  Schema.Struct({
    kind: Schema.Literal('cast-vote'),
    id: Schema.String,
    spaceId: Schema.String,
    weekOf: Schema.String,
    profileId: Schema.String,
    recipeId: Schema.String,
    vote: Messages.MealVoteSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal('delete-meal'),
    id: Schema.String,
  }),
  Schema.Struct({
    kind: Schema.Literal('restore-meal'),
    meal: UndoSchemas.UndoMealPayload,
  }),
  Schema.Struct({
    kind: Schema.Literal('restore-pantry'),
    item: UndoSchemas.UndoPantryPayload,
  }),
  Schema.Struct({
    kind: Schema.Literal('restore-shopping'),
    item: UndoSchemas.UndoShoppingPayload,
  }),
  Schema.Struct({
    kind: Schema.Literal('toggle-shopping'),
    id: Schema.String,
    checked: Schema.Boolean,
  }),
  Schema.Struct({
    kind: Schema.Literal('remove-shopping'),
    id: Schema.String,
  }),
  Schema.Struct({
    kind: Schema.Literal('clear-checked-shopping'),
    ids: Schema.Array(Schema.String),
  }),
  Schema.Struct({
    kind: Schema.Literal('upsert-profile'),
    id: Schema.String,
    spaceId: Schema.String,
    name: Schema.String,
    initials: Schema.String,
    colorSlot: Schema.Number,
    kcalTarget: Schema.Number,
    proteinTarget: Schema.Number,
    carbsTarget: Schema.Number,
    fatTarget: Schema.Number,
    programId: Schema.String,
  }),
  Schema.Struct({
    kind: Schema.Literal('upsert-profile-full'),
    id: Schema.String,
    spaceId: Schema.String,
    name: Schema.String,
    role: Schema.Literals(['owner', 'member']),
    initials: Schema.String,
    colorSlot: Schema.Number,
    phase: Messages.BlueprintPhaseSchema,
    kcalTarget: Schema.Number,
    proteinTarget: Schema.Number,
    carbsTarget: Schema.Number,
    fatTarget: Schema.Number,
    trainingKcalTarget: Schema.Number,
    restKcalTarget: Schema.Number,
    stepsDaily: Schema.Number,
    programId: Schema.String,
    avoidList: Schema.Array(Schema.String),
    setupComplete: Schema.Boolean,
  }),
  Schema.Struct({
    kind: Schema.Literal('delete-profile'),
    id: Schema.String,
  }),
  Schema.Struct({
    kind: Schema.Literal('save-personal-vitals'),
    id: Schema.String,
    userId: Schema.String,
    date: Schema.String,
    weightLb: Schema.NullOr(Schema.Number),
    bodyFatPct: Schema.NullOr(Schema.Number),
    steps: Schema.NullOr(Schema.Number),
    activeKcal: Schema.NullOr(Schema.Number),
    restingKcal: Schema.NullOr(Schema.Number),
    sleepHours: Schema.NullOr(Schema.Number),
    waterOz: Schema.NullOr(Schema.Number),
    restingHrBpm: Schema.NullOr(Schema.Number),
    hrvMs: Schema.NullOr(Schema.Number),
    creatineDone: Schema.Boolean,
    workoutDone: Schema.Boolean,
    zone2Done: Schema.Boolean,
    source: Messages.VitalsSourceSchema,
    healthSyncedAt: Schema.NullOr(Schema.String),
  }),
  Schema.Struct({
    kind: Schema.Literal('log-meal'),
    spaceId: Schema.String,
    profileId: Schema.String,
    date: Schema.String,
    mealSlot: Messages.MealSlotSchema,
    title: Schema.String,
    notes: Schema.String,
    kcal: Schema.Number,
    proteinG: Schema.Number,
    carbsG: Schema.Number,
    fatG: Schema.Number,
    source: Messages.MealSourceSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal('update-meal-log'),
    id: Schema.String,
    mealSlot: Messages.MealSlotSchema,
    title: Schema.String,
    notes: Schema.String,
    kcal: Schema.Number,
    proteinG: Schema.Number,
    carbsG: Schema.Number,
    fatG: Schema.Number,
  }),
  Schema.Struct({
    kind: Schema.Literal('clear-vote'),
    id: Schema.String,
  }),
  Schema.Struct({
    kind: Schema.Literal('assign-meal-plan-slot'),
    id: Schema.String,
    spaceId: Schema.String,
    weekOf: Schema.String,
    dayKey: Schema.String,
    mealSlot: Messages.MealSlotSchema,
    recipeId: Schema.String,
    servings: Schema.Number,
    assignedBy: Schema.String,
  }),
  Schema.Struct({
    kind: Schema.Literal('clear-meal-plan-slot'),
    id: Schema.String,
  }),
  Schema.Struct({
    kind: Schema.Literal('update-shopping-item'),
    id: Schema.String,
    name: Schema.String,
    quantity: Schema.String,
    aisle: Messages.ShoppingAisleSchema,
    note: Schema.String,
  }),
  Schema.Struct({
    kind: Schema.Literal('log-personal-workout'),
    userId: Schema.String,
    date: Schema.String,
    programId: Schema.String,
    dayKey: Schema.String,
    title: Schema.String,
    durationMinutes: Schema.Number,
    activeKcal: Schema.NullOr(Schema.Number),
    setsJson: Schema.String,
    completedAt: Schema.String,
    exportedToHealth: Schema.Boolean,
  }),
]);

/** Dispatches local-first Fond sync commands to ClientSync. */
export class RunFondMutation extends Command.Service<RunFondMutation>()('fond/RunFondMutation', {
  args: { action: FondMutationAction },
  mode: 'queue',
}) {
  static readonly layer = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) =>
        ({ action }) =>
          Effect.sync(() => {
            Match.value(action).pipe(
              Match.discriminatorsExhaustive('kind')({
                'confirm-match': ({ id, itemId, displayName }) => {
                  pool.run(Contract.updatePantryItem, {
                    id,
                    itemId,
                    displayName,
                    matchStatus: 'verified',
                    suggestedItemId: null,
                    suggestedName: null,
                  });
                },
                'keep-custom': ({ id }) => {
                  pool.run(Contract.updatePantryItem, {
                    id,
                    matchStatus: 'custom',
                    suggestedItemId: null,
                    suggestedName: null,
                  });
                },
                'set-level': ({ id, level }) => {
                  pool.run(Contract.updatePantryItem, { id, level });
                },
                'update-pantry-item': ({ kind: _kind, ...input }) => {
                  pool.run(Contract.updatePantryItem, {
                    id: input.id,
                    displayName: input.displayName,
                    amount: input.amount,
                    unit: input.unit,
                    storage: input.storage,
                    level: input.level,
                    useBy: input.useBy,
                  });
                },
                'remove-pantry': ({ id }) => {
                  pool.run(Contract.removePantryItem, { id });
                },
                'save-checkin': ({ kind: _kind, ...input }) => {
                  pool.run(Contract.saveCheckin, input);
                },
                'cast-vote': ({ kind: _kind, ...input }) => {
                  pool.run(Contract.castMealVote, input);
                },
                'delete-meal': ({ id }) => {
                  pool.run(Contract.deleteMealLog, { id });
                },
                'restore-meal': ({ meal }) => {
                  pool.run(Contract.logMeal, meal);
                },
                'restore-pantry': ({ item }) => {
                  pool.run(Contract.addPantryItem, item);
                },
                'restore-shopping': ({ item }) => {
                  pool.run(Contract.addShoppingItem, item);
                },
                'toggle-shopping': ({ id, checked }) => {
                  pool.run(Contract.toggleShoppingItem, { id, checked });
                },
                'remove-shopping': ({ id }) => {
                  pool.run(Contract.removeShoppingItem, { id });
                },
                'clear-checked-shopping': ({ ids }) => {
                  for (const id of ids) {
                    pool.run(Contract.removeShoppingItem, { id });
                  }
                },
                'upsert-profile': ({
                  id,
                  spaceId,
                  name,
                  initials,
                  colorSlot,
                  kcalTarget,
                  proteinTarget,
                  carbsTarget,
                  fatTarget,
                  programId,
                }) => {
                  pool.run(Contract.upsertProfile, {
                    id,
                    spaceId,
                    name,
                    role: 'member',
                    initials,
                    colorSlot,
                    phase: 'cut',
                    kcalTarget,
                    proteinTarget,
                    carbsTarget,
                    fatTarget,
                    trainingKcalTarget: kcalTarget + 150,
                    restKcalTarget: Math.max(1200, kcalTarget - 150),
                    stepsDaily: 8000,
                    programId,
                    avoidList: [],
                    setupComplete: true,
                  });
                },
                'upsert-profile-full': ({ kind: _kind, ...input }) => {
                  pool.run(Contract.upsertProfile, input);
                },
                'delete-profile': ({ id }) => {
                  pool.run(PersonalContract.deleteProfile, { id });
                },
                'save-personal-vitals': ({ kind: _kind, ...input }) => {
                  pool.run(PersonalContract.savePersonalVitals, input);
                },
                'log-meal': ({ kind: _kind, ...input }) => {
                  pool.run(Contract.logMeal, input);
                },
                'update-meal-log': ({ kind: _kind, ...input }) => {
                  pool.run(PersonalContract.updateMealLog, input);
                },
                'clear-vote': ({ id }) => {
                  pool.run(PersonalContract.clearMealVote, { id });
                },
                'assign-meal-plan-slot': ({ kind: _kind, ...input }) => {
                  pool.run(PersonalContract.assignMealPlanSlot, input);
                },
                'clear-meal-plan-slot': ({ id }) => {
                  pool.run(PersonalContract.clearMealPlanSlot, { id });
                },
                'update-shopping-item': ({ kind: _kind, ...input }) => {
                  pool.run(PersonalContract.updateShoppingItem, input);
                },
                'log-personal-workout': ({ kind: _kind, ...input }) => {
                  pool.run(PersonalContract.logPersonalWorkout, input);
                },
              }),
            );
          }),
    ),
  );
}
