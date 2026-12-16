import * as Access from '@repo/access/contract/access';
import * as FondFields from '@repo/fond/contract/fields';
import * as PersonalContract from '@repo/fond/contract/personal';
import * as ContractCommand from '@repo/sync/contract/command';
import * as Define from '@repo/sync/contract/define';
import * as Fields from '@repo/sync/contract/fields';
import * as ContractRecord from '@repo/sync/contract/record';
import type { RowOf } from '@repo/sync/contract/record';
import { route } from '@repo/sync/contract/route';

export type PantryStorage = 'freezer' | 'fridge' | 'pantry' | 'counter';
export type PantryLevel = 'full' | 'mostly' | 'half' | 'low' | 'out';
export type PantryMatchStatus = 'verified' | 'needs-review' | 'custom';
export type HouseholdRole = 'owner' | 'member';
export type BlueprintPhase = 'cut' | 'recomp' | 'bulk' | 'maintain';
export type MealVoteChoice = 'yes' | 'no' | 'craving';
export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type MealLogSource = 'photo' | 'agent' | 'manual' | 'recipe';
export type ShoppingAisle = 'produce' | 'meat' | 'dairy' | 'pantry' | 'frozen' | 'bakery' | 'other';

/** One tracked lot in the household kitchen pantry, scoped to a space. */
export const pantryItemRecord = ContractRecord.record('PantryItem', {
  fields: {
    id: 'string',
    spaceId: 'string',
    ...FondFields.pantryFields,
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
    ...FondFields.profileFields,
    createdAt: 'string',
    updatedAt: 'string',
  },
  groups: [Access.spaceGroup.by('spaceId')],
});
export type HouseholdProfile = RowOf<typeof householdProfileRecord>;

/** One profile's daily habit and biometric check-in. */
export const dailyCheckinRecord = ContractRecord.record('DailyCheckin', {
  fields: { id: 'string', spaceId: 'string', ...FondFields.checkinFields, updatedAt: 'string' },
  groups: [Access.spaceGroup.by('spaceId')],
});
export type DailyCheckin = RowOf<typeof dailyCheckinRecord>;

/** One profile's weekly meal ballot vote on a candidate recipe. */
export const mealVoteRecord = ContractRecord.record('MealVote', {
  fields: { id: 'string', spaceId: 'string', ...FondFields.mealVoteFields, updatedAt: 'string' },
  groups: [Access.spaceGroup.by('spaceId')],
});
export type MealVote = RowOf<typeof mealVoteRecord>;

/** One logged meal with calories and macros for a household profile. */
export const mealLogRecord = ContractRecord.record('MealLog', {
  fields: {
    id: 'string',
    spaceId: 'string',
    ...FondFields.mealLogFields,
    createdAt: 'string',
    updatedAt: 'string',
  },
  groups: [Access.spaceGroup.by('spaceId')],
});
export type MealLog = RowOf<typeof mealLogRecord>;

/** One item on the synced household shopping list, scoped to a space. */
export const shoppingListItemRecord = ContractRecord.record('ShoppingListItem', {
  fields: {
    id: 'string',
    spaceId: 'string',
    ...FondFields.shoppingListItemFields,
    createdAt: 'string',
    updatedAt: 'string',
  },
  groups: [Access.spaceGroup.by('spaceId')],
});
export type ShoppingListItem = RowOf<typeof shoppingListItemRecord>;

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

export const shoppingListOf = ContractRecord.load(
  'fond/shopping-list-of-space',
  shoppingListItemRecord,
  Access.spaceGroup,
  {
    tool: {
      says: 'List household shopping list items of a space.',
      fields: ['name', 'quantity', 'aisle', 'checked'],
    },
  },
);

/** Appends a new pantry lot; never overwrites an existing lot with the same ID. */
export const addPantryItem = ContractCommand.command('fond/add-pantry-item', {
  input: { id: 'new-id', spaceId: 'string', ...FondFields.pantryFields, at: 'now' },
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
    level: Fields.optional(FondFields.levelField),
    storage: Fields.optional(FondFields.storageField),
    amount: 'number?',
    unit: Fields.optional(FondFields.unitField),
    displayName: Fields.optional(FondFields.displayNameField),
    itemId: Fields.optional(FondFields.itemIdField),
    matchStatus: Fields.optional(FondFields.matchStatusField),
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
  input: { id: 'string', spaceId: 'string', ...FondFields.profileFields, at: 'now' },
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
  input: { id: 'string', spaceId: 'string', ...FondFields.checkinFields, at: 'now' },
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
  input: { id: 'string', spaceId: 'string', ...FondFields.mealVoteFields, at: 'now' },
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
  input: { id: 'new-id', spaceId: 'string', ...FondFields.mealLogFields, at: 'now' },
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

/** Appends a shopping list item; never overwrites an existing item with the same ID. */
export const addShoppingItem = ContractCommand.command('fond/add-shopping-item', {
  input: { id: 'new-id', spaceId: 'string', ...FondFields.shoppingListItemFields, at: 'now' },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'adds',
    idempotent: true,
    closed: true,
    says: 'Append one shopping list item to a household space without overwriting existing items.',
  },
});

/** Toggles the checked state of an existing shopping list item. */
export const toggleShoppingItem = ContractCommand.command('fond/toggle-shopping-item', {
  input: { id: 'string', checked: 'boolean', at: 'now' },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'changes',
    idempotent: true,
    closed: true,
    says: 'Toggle the checked state of an existing shopping list item.',
  },
});

/** Removes one shopping list item by ID. */
export const removeShoppingItem = ContractCommand.command('fond/remove-shopping-item', {
  input: { id: 'string', at: 'now' },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'removes',
    idempotent: true,
    closed: true,
    says: 'Remove one shopping list item from a household space.',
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
    shoppingListItemRecord,
    PersonalContract.personalDailyVitalsRecord,
    PersonalContract.personalWorkoutSessionRecord,
    PersonalContract.mealPlanSlotRecord,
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
    addShoppingItem,
    toggleShoppingItem,
    removeShoppingItem,
    PersonalContract.savePersonalVitals,
    PersonalContract.logPersonalWorkout,
    PersonalContract.assignMealPlanSlot,
    PersonalContract.clearMealPlanSlot,
    PersonalContract.updateMealLog,
    PersonalContract.clearMealVote,
    PersonalContract.updateShoppingItem,
    PersonalContract.deleteProfile,
  ],
  loads: [
    pantryOf,
    profilesOf,
    checkinsOf,
    mealVotesOf,
    mealLogsOf,
    shoppingListOf,
    PersonalContract.personalVitalsOf,
    PersonalContract.personalWorkoutsOf,
    PersonalContract.mealPlanOf,
  ],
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
