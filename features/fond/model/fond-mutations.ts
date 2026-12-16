import * as Messages from '@features/fond/model/fond-messages';
import * as Contract from '@repo/fond/contract/fond';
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
    meal: Messages.UndoMealPayload,
  }),
  Schema.Struct({
    kind: Schema.Literal('restore-pantry'),
    item: Messages.UndoPantryPayload,
  }),
  Schema.Struct({
    kind: Schema.Literal('restore-shopping'),
    item: Messages.UndoShoppingPayload,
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
              }),
            );
          }),
    ),
  );
}
