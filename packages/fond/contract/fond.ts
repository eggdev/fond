import * as Access from '@repo/access/contract/access';
import * as ContractCommand from '@repo/sync/contract/command';
import * as Define from '@repo/sync/contract/define';
import * as Fields from '@repo/sync/contract/fields';
import * as ContractRecord from '@repo/sync/contract/record';
import type { RowOf } from '@repo/sync/contract/record';
import { route } from '@repo/sync/contract/route';

const itemIdField = Fields.text({ max: 120 });
const displayNameField = Fields.text({ max: 160, min: 1 });
const rawInputField = Fields.text({ max: 200 });
const storageField = Fields.oneOf('freezer', 'fridge', 'pantry', 'counter');
const unitField = Fields.text({ max: 32 });
const levelField = Fields.oneOf('full', 'mostly', 'half', 'low', 'out');
const matchStatusField = Fields.oneOf('verified', 'needs-review', 'custom');
const addedByField = Fields.text({ max: 80 });
const profileNameField = Fields.text({ max: 80, min: 1 });
const profileRoleField = Fields.oneOf('owner', 'member');
const initialsField = Fields.text({ max: 4, min: 1 });
const phaseField = Fields.oneOf('cut', 'recomp', 'bulk', 'maintain');
const programIdField = Fields.text({ max: 80 });
const avoidListField = Fields.list('string');
const profileIdField = Fields.text({ max: 80, min: 1 });
const dateField = Fields.text({ max: 20, min: 1 });
const recipeIdField = Fields.text({ max: 120, min: 1 });
const voteField = Fields.oneOf('yes', 'no', 'craving');
const mealSlotField = Fields.oneOf('breakfast', 'lunch', 'dinner', 'snack');
const mealLogSourceField = Fields.oneOf('photo', 'agent', 'manual', 'recipe');
const mealNotesField = Fields.text({ max: 600 });

export type PantryStorage = 'freezer' | 'fridge' | 'pantry' | 'counter';
export type PantryLevel = 'full' | 'mostly' | 'half' | 'low' | 'out';
export type PantryMatchStatus = 'verified' | 'needs-review' | 'custom';
export type HouseholdRole = 'owner' | 'member';
export type BlueprintPhase = 'cut' | 'recomp' | 'bulk' | 'maintain';
export type MealVoteChoice = 'yes' | 'no' | 'craving';
export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type MealLogSource = 'photo' | 'agent' | 'manual' | 'recipe';

const pantryFields = {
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

const profileFields = {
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

const checkinFields = {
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

const mealVoteFields = {
  weekOf: dateField,
  profileId: profileIdField,
  recipeId: recipeIdField,
  vote: voteField,
} as const;

const mealLogFields = {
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

/** One tracked lot in the household kitchen pantry, scoped to a space. */
export const pantryItemRecord = ContractRecord.record('PantryItem', {
  fields: {
    id: 'string',
    spaceId: 'string',
    ...pantryFields,
    createdAt: 'string',
    updatedAt: 'string',
  },
  groups: [Access.spaceGroup.by('spaceId')],
});
export type PantryItem = RowOf<typeof pantryItemRecord>;

/** A household member's nutrition, training and blueprint targets. */
export const householdProfileRecord = ContractRecord.record('HouseholdProfile', {
  fields: {
    id: 'string',
    spaceId: 'string',
    ...profileFields,
    createdAt: 'string',
    updatedAt: 'string',
  },
  groups: [Access.spaceGroup.by('spaceId')],
});
export type HouseholdProfile = RowOf<typeof householdProfileRecord>;

/** One profile's daily habit and biometric check-in. */
export const dailyCheckinRecord = ContractRecord.record('DailyCheckin', {
  fields: { id: 'string', spaceId: 'string', ...checkinFields, updatedAt: 'string' },
  groups: [Access.spaceGroup.by('spaceId')],
});
export type DailyCheckin = RowOf<typeof dailyCheckinRecord>;

/** One profile's weekly meal ballot vote on a candidate recipe. */
export const mealVoteRecord = ContractRecord.record('MealVote', {
  fields: { id: 'string', spaceId: 'string', ...mealVoteFields, updatedAt: 'string' },
  groups: [Access.spaceGroup.by('spaceId')],
});
export type MealVote = RowOf<typeof mealVoteRecord>;

/** One logged meal with calories and macros for a household profile. */
export const mealLogRecord = ContractRecord.record('MealLog', {
  fields: {
    id: 'string',
    spaceId: 'string',
    ...mealLogFields,
    createdAt: 'string',
    updatedAt: 'string',
  },
  groups: [Access.spaceGroup.by('spaceId')],
});
export type MealLog = RowOf<typeof mealLogRecord>;

export const pantryOf = ContractRecord.load(
  'fond/pantry-of-space',
  pantryItemRecord,
  Access.spaceGroup,
  {
    tool: {
      says: 'List the pantry items of a household space.',
      fields: ['displayName', 'storage', 'level', 'matchStatus'],
    },
  },
);

export const profilesOf = ContractRecord.load(
  'fond/profiles-of-space',
  householdProfileRecord,
  Access.spaceGroup,
  {
    tool: {
      says: 'List the household profiles of a space.',
      fields: ['name', 'phase', 'kcalTarget', 'proteinTarget', 'programId'],
    },
  },
);

export const checkinsOf = ContractRecord.load(
  'fond/checkins-of-space',
  dailyCheckinRecord,
  Access.spaceGroup,
  {
    tool: {
      says: 'List daily check-ins of a household space.',
      fields: ['profileId', 'date', 'proteinHit', 'workoutDone'],
    },
  },
);

export const mealVotesOf = ContractRecord.load(
  'fond/meal-votes-of-space',
  mealVoteRecord,
  Access.spaceGroup,
  {
    tool: {
      says: 'List weekly meal votes of a household space.',
      fields: ['weekOf', 'profileId', 'recipeId', 'vote'],
    },
  },
);

export const mealLogsOf = ContractRecord.load(
  'fond/meal-logs-of-space',
  mealLogRecord,
  Access.spaceGroup,
  {
    tool: {
      says: 'List logged meals of a household space.',
      fields: ['profileId', 'date', 'mealSlot', 'title', 'kcal', 'proteinG'],
    },
  },
);

/** Appends a new pantry lot; never overwrites an existing lot with the same ID. */
export const addPantryItem = ContractCommand.command('fond/add-pantry-item', {
  input: { id: 'new-id', spaceId: 'string', ...pantryFields, at: 'now' },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'adds',
    idempotent: true,
    closed: true,
    says: 'Append one pantry lot to a household space without overwriting existing lots.',
  },
});

/** Updates fields on an existing pantry lot. */
export const updatePantryItem = ContractCommand.command('fond/update-pantry-item', {
  input: {
    id: 'string',
    level: Fields.optional(levelField),
    storage: Fields.optional(storageField),
    amount: 'number?',
    unit: Fields.optional(unitField),
    displayName: Fields.optional(displayNameField),
    itemId: Fields.optional(itemIdField),
    matchStatus: Fields.optional(matchStatusField),
    suggestedItemId: 'string?',
    suggestedName: 'string?',
    confidence: 'number?',
    useBy: 'string?',
    at: 'now',
  },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'changes',
    idempotent: true,
    closed: true,
    says: 'Update stock level, storage, quantity, or catalog match on an existing pantry lot.',
  },
});

/** Removes one pantry lot by ID. */
export const removePantryItem = ContractCommand.command('fond/remove-pantry-item', {
  input: { id: 'string', at: 'now' },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'removes',
    idempotent: true,
    closed: true,
    says: 'Remove one pantry lot from a household space.',
  },
});

/** Creates or updates a household member profile. */
export const upsertProfile = ContractCommand.command('fond/upsert-profile', {
  input: { id: 'string', spaceId: 'string', ...profileFields, at: 'now' },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'changes',
    idempotent: true,
    closed: true,
    says: 'Create or update a household member profile and its nutrition and training targets.',
  },
});

/** Creates or updates a profile's daily check-in record. */
export const saveCheckin = ContractCommand.command('fond/save-checkin', {
  input: { id: 'string', spaceId: 'string', ...checkinFields, at: 'now' },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'changes',
    idempotent: true,
    closed: true,
    says: 'Save a profile daily habit and biometric check-in.',
  },
});

/** Casts or updates a profile's weekly meal vote. */
export const castMealVote = ContractCommand.command('fond/cast-meal-vote', {
  input: { id: 'string', spaceId: 'string', ...mealVoteFields, at: 'now' },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'changes',
    idempotent: true,
    closed: true,
    says: 'Cast or update a household profile vote for a weekly meal candidate.',
  },
});

/** Logs a meal with calories and macros for a household profile. */
export const logMeal = ContractCommand.command('fond/log-meal', {
  input: { id: 'new-id', spaceId: 'string', ...mealLogFields, at: 'now' },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'adds',
    idempotent: true,
    closed: true,
    says: 'Log a meal with calories and macros for a household profile.',
  },
});

/** Deletes one logged meal by ID. */
export const deleteMealLog = ContractCommand.command('fond/delete-meal-log', {
  input: { id: 'string', at: 'now' },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'removes',
    idempotent: true,
    closed: true,
    says: 'Delete a logged meal by ID.',
  },
});

export const fondCatalogRoute = route('fond/catalog', {
  method: 'GET',
  path: '/api/fond/catalog',
  body: 'none',
  says: 'The Fond web and native clients fetch ingredients, concepts, recipes, programs, and snapshot data.',
});

export const fondParsePantryRoute = route('fond/parse-pantry', {
  method: 'POST',
  path: '/api/fond/pantry/parse',
  body: { text: Fields.text({ max: 4000, min: 1 }) },
  says: 'A household member pastes free-text pantry lines to parse and match against Fond ingredients.',
});

export const fondSeedRoute = route('fond/seed', {
  method: 'POST',
  path: '/api/fond/seed',
  body: { spaceId: 'string' },
  says: 'Seeds a household space idempotently from Fond pantry.json and profiles.json data.',
});

export const fondCalendarRoute = route('fond/calendar', {
  method: 'GET',
  path: '/api/fond/calendar.ics',
  body: 'none',
  says: 'Calendar apps subscribe to the household training and meal blueprint iCalendar feed.',
});

export const fondParseMealPhotoRoute = route('fond/parse-meal-photo', {
  method: 'POST',
  path: '/api/fond/photo/meal',
  body: 'none',
  says: 'A household member uploads a meal photo or description for Gemini 4 Neon macro estimation and optional logging.',
});

export const fondParseReceiptPhotoRoute = route('fond/parse-receipt-photo', {
  method: 'POST',
  path: '/api/fond/photo/receipt',
  body: 'none',
  says: 'A household member uploads a grocery receipt or haul photo for Gemini 4 Neon extraction and pantry catalog matching.',
});

export const fondAgentChatRoute = route('fond/agent-chat', {
  method: 'POST',
  path: '/api/fond/agent/chat',
  body: 'none',
  says: 'A household member chats with the Gemini 4 Neon kitchen and nutrition coach to answer questions and take synced household actions.',
});

export const fondContract = Define.defineContract('fond', {
  records: [
    pantryItemRecord,
    householdProfileRecord,
    dailyCheckinRecord,
    mealVoteRecord,
    mealLogRecord,
  ],
  commands: [
    addPantryItem,
    updatePantryItem,
    removePantryItem,
    upsertProfile,
    saveCheckin,
    castMealVote,
    logMeal,
    deleteMealLog,
  ],
  loads: [pantryOf, profilesOf, checkinsOf, mealVotesOf, mealLogsOf],
  jobs: [],
  routes: [
    fondCatalogRoute,
    fondParsePantryRoute,
    fondSeedRoute,
    fondCalendarRoute,
    fondParseMealPhotoRoute,
    fondParseReceiptPhotoRoute,
    fondAgentChatRoute,
  ],
  workflows: [],
});
