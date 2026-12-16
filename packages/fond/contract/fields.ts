import * as Fields from '@repo/sync/contract/fields';

export const itemIdField = Fields.text({ max: 120 });
export const displayNameField = Fields.text({ max: 160, min: 1 });
export const rawInputField = Fields.text({ max: 200 });
export const storageField = Fields.oneOf('freezer', 'fridge', 'pantry', 'counter');
export const unitField = Fields.text({ max: 32 });
export const levelField = Fields.oneOf('full', 'mostly', 'half', 'low', 'out');
export const matchStatusField = Fields.oneOf('verified', 'needs-review', 'custom');
export const addedByField = Fields.text({ max: 80 });
export const profileNameField = Fields.text({ max: 80, min: 1 });
export const profileRoleField = Fields.oneOf('owner', 'member');
export const initialsField = Fields.text({ max: 4, min: 1 });
export const phaseField = Fields.oneOf('cut', 'recomp', 'bulk', 'maintain');
export const programIdField = Fields.text({ max: 80 });
export const avoidListField = Fields.list('string');
export const profileIdField = Fields.text({ max: 80, min: 1 });
export const dateField = Fields.text({ max: 20, min: 1 });
export const recipeIdField = Fields.text({ max: 120, min: 1 });
export const voteField = Fields.oneOf('yes', 'no', 'craving');
export const mealSlotField = Fields.oneOf('breakfast', 'lunch', 'dinner', 'snack');
export const mealLogSourceField = Fields.oneOf('photo', 'agent', 'manual', 'recipe');
export const mealNotesField = Fields.text({ max: 600 });
export const aisleField = Fields.oneOf(
  'produce',
  'meat',
  'dairy',
  'pantry',
  'frozen',
  'bakery',
  'other',
);
export const shoppingQuantityField = Fields.text({ max: 60 });
export const shoppingNoteField = Fields.text({ max: 200 });
export const vitalsSourceField = Fields.oneOf('healthkit', 'manual', 'agent');
export const dayKeyField = Fields.text({ max: 32, min: 1 });
export const setsJsonField = Fields.text({ max: 8000 });

export const pantryFields = {
  itemId: itemIdField,
  displayName: displayNameField,
  rawInput: rawInputField,
  storage: storageField,
  amount: 'number',
  unit: unitField,
  level: levelField,
  matchStatus: matchStatusField,
  suggestedItemId: 'string?',
  suggestedName: 'string?',
  confidence: 'number?',
  addedBy: addedByField,
  useBy: 'string?',
} as const;

export const profileFields = {
  name: profileNameField,
  role: profileRoleField,
  initials: initialsField,
  colorSlot: 'integer',
  phase: phaseField,
  kcalTarget: 'integer',
  proteinTarget: 'integer',
  carbsTarget: 'integer',
  fatTarget: 'integer',
  trainingKcalTarget: 'integer',
  restKcalTarget: 'integer',
  stepsDaily: 'integer',
  programId: programIdField,
  avoidList: avoidListField,
  setupComplete: 'boolean',
} as const;

export const checkinFields = {
  profileId: profileIdField,
  date: dateField,
  weightLb: 'number?',
  steps: 'integer?',
  proteinHit: 'boolean',
  kcalHit: 'boolean',
  creatine: 'boolean',
  sleepHours: 'number?',
  workoutDone: 'boolean',
  zone2Done: 'boolean',
} as const;

export const mealVoteFields = {
  weekOf: dateField,
  profileId: profileIdField,
  recipeId: recipeIdField,
  vote: voteField,
} as const;

export const mealLogFields = {
  profileId: profileIdField,
  date: dateField,
  mealSlot: mealSlotField,
  title: displayNameField,
  notes: mealNotesField,
  kcal: 'integer',
  proteinG: 'integer',
  carbsG: 'integer',
  fatG: 'integer',
  source: mealLogSourceField,
} as const;

export const shoppingListItemFields = {
  name: displayNameField,
  quantity: shoppingQuantityField,
  aisle: aisleField,
  checked: 'boolean',
  note: shoppingNoteField,
  addedBy: addedByField,
} as const;

export const personalVitalsFields = {
  date: dateField,
  weightLb: 'number?',
  bodyFatPct: 'number?',
  steps: 'integer?',
  activeKcal: 'integer?',
  restingKcal: 'integer?',
  sleepHours: 'number?',
  waterOz: 'number?',
  restingHrBpm: 'integer?',
  hrvMs: 'integer?',
  creatineDone: 'boolean',
  workoutDone: 'boolean',
  zone2Done: 'boolean',
  source: vitalsSourceField,
  healthSyncedAt: 'string?',
} as const;

export const personalWorkoutFields = {
  date: dateField,
  programId: programIdField,
  dayKey: dayKeyField,
  title: displayNameField,
  durationMinutes: 'integer',
  activeKcal: 'integer?',
  setsJson: setsJsonField,
  completedAt: 'string',
  exportedToHealth: 'boolean',
} as const;

export const mealPlanSlotFields = {
  weekOf: dateField,
  dayKey: dayKeyField,
  mealSlot: mealSlotField,
  recipeId: recipeIdField,
  servings: 'integer',
  assignedBy: addedByField,
} as const;
