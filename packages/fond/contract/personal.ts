import * as Access from '@repo/access/contract/access';
import * as FondFields from '@repo/fond/contract/fields';
import * as ContractCommand from '@repo/sync/contract/command';
import * as EngineGroups from '@repo/sync/contract/engine-groups';
import * as ContractRecord from '@repo/sync/contract/record';
import type { RowOf } from '@repo/sync/contract/record';

export type VitalsSource = 'healthkit' | 'manual' | 'agent';

/** Private daily biometrics, hydration, and habits of one signed-in user. */
export const personalDailyVitalsRecord = ContractRecord.record('PersonalDailyVitals', {
  fields: {
    id: 'string',
    userId: 'string',
    ...FondFields.personalVitalsFields,
    updatedAt: 'string',
  },
  groups: [EngineGroups.userGroup.by('userId')],
});
export type PersonalDailyVitals = RowOf<typeof personalDailyVitalsRecord>;

/** Private completed workout session with executed sets and duration. */
export const personalWorkoutSessionRecord = ContractRecord.record('PersonalWorkoutSession', {
  fields: {
    id: 'string',
    userId: 'string',
    ...FondFields.personalWorkoutFields,
    updatedAt: 'string',
  },
  groups: [EngineGroups.userGroup.by('userId')],
});
export type PersonalWorkoutSession = RowOf<typeof personalWorkoutSessionRecord>;

/** Assigned weekly dinner or meal slot in a household space. */
export const mealPlanSlotRecord = ContractRecord.record('MealPlanSlot', {
  fields: {
    id: 'string',
    spaceId: 'string',
    ...FondFields.mealPlanSlotFields,
    updatedAt: 'string',
  },
  groups: [Access.spaceGroup.by('spaceId')],
});
export type MealPlanSlot = RowOf<typeof mealPlanSlotRecord>;

export const personalVitalsOf = ContractRecord.load(
  'fond/personal-vitals-of-user',
  personalDailyVitalsRecord,
  EngineGroups.userGroup,
  {
    tool: {
      says: 'List private daily vitals of the signed-in user.',
      fields: ['date', 'weightLb', 'steps', 'sleepHours', 'waterOz', 'workoutDone'],
    },
  },
);

export const personalWorkoutsOf = ContractRecord.load(
  'fond/personal-workouts-of-user',
  personalWorkoutSessionRecord,
  EngineGroups.userGroup,
  {
    tool: {
      says: 'List private completed workout sessions of the signed-in user.',
      fields: ['date', 'programId', 'dayKey', 'title', 'durationMinutes'],
    },
  },
);

export const mealPlanOf = ContractRecord.load(
  'fond/meal-plan-of-space',
  mealPlanSlotRecord,
  Access.spaceGroup,
  {
    tool: {
      says: 'List weekly meal plan slots of a household space.',
      fields: ['weekOf', 'dayKey', 'mealSlot', 'recipeId', 'servings'],
    },
  },
);

/** Upserts private daily vitals scoped strictly to the signed-in user group. */
export const savePersonalVitals = ContractCommand.command('fond/save-personal-vitals', {
  input: { id: 'string', userId: 'string', ...FondFields.personalVitalsFields, at: 'now' },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'changes',
    idempotent: true,
    closed: true,
    says: 'Save or update private daily vitals, hydration, and habits for the signed-in user.',
  },
});

/** Appends a private completed workout session scoped to the signed-in user group. */
export const logPersonalWorkout = ContractCommand.command('fond/log-personal-workout', {
  input: { id: 'new-id', userId: 'string', ...FondFields.personalWorkoutFields, at: 'now' },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'adds',
    idempotent: true,
    closed: true,
    says: 'Log a private completed workout session for the signed-in user.',
  },
});

/** Assigns or updates a recipe in a household weekly meal plan slot. */
export const assignMealPlanSlot = ContractCommand.command('fond/assign-meal-plan-slot', {
  input: { id: 'string', spaceId: 'string', ...FondFields.mealPlanSlotFields, at: 'now' },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'changes',
    idempotent: true,
    closed: true,
    says: 'Assign a recipe to a weekly household meal plan slot.',
  },
});

/** Clears a household weekly meal plan slot by ID. */
export const clearMealPlanSlot = ContractCommand.command('fond/clear-meal-plan-slot', {
  input: { id: 'string', at: 'now' },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'removes',
    idempotent: true,
    closed: true,
    says: 'Clear a weekly household meal plan slot by ID.',
  },
});

/** Edits title, slot, macros, or notes of an existing logged meal. */
export const updateMealLog = ContractCommand.command('fond/update-meal-log', {
  input: {
    id: 'string',
    mealSlot: FondFields.mealSlotField,
    title: FondFields.displayNameField,
    notes: FondFields.mealNotesField,
    kcal: 'integer',
    proteinG: 'integer',
    carbsG: 'integer',
    fatG: 'integer',
    at: 'now',
  },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'changes',
    idempotent: true,
    closed: true,
    says: 'Update an existing logged meal entry.',
  },
});

/** Removes a weekly meal ballot vote by ID. */
export const clearMealVote = ContractCommand.command('fond/clear-meal-vote', {
  input: { id: 'string', at: 'now' },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'removes',
    idempotent: true,
    closed: true,
    says: 'Clear a household profile weekly meal vote by ID.',
  },
});

/** Edits name, quantity, aisle, or note of an existing shopping list item. */
export const updateShoppingItem = ContractCommand.command('fond/update-shopping-item', {
  input: {
    id: 'string',
    name: FondFields.displayNameField,
    quantity: FondFields.shoppingQuantityField,
    aisle: FondFields.aisleField,
    note: FondFields.shoppingNoteField,
    at: 'now',
  },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'changes',
    idempotent: true,
    closed: true,
    says: 'Update name, quantity, aisle, or note on an existing shopping list item.',
  },
});

/** Removes a household member profile by ID while preserving the last profile. */
export const deleteProfile = ContractCommand.command('fond/delete-profile', {
  input: { id: 'string', at: 'now' },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'removes',
    idempotent: true,
    closed: true,
    says: 'Remove a non-last household member profile by ID.',
  },
});
