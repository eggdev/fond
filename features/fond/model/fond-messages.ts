import * as CatalogTypes from '@features/fond/model/catalog-types';
import type { FondCatalogPayload } from '@features/fond/model/catalog-types';
import * as AuthTypes from '@repo/identity/types/auth';
import { Option, Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const PantryZoneFilter = Schema.Literals([
  'all',
  'review',
  'freezer',
  'fridge',
  'pantry',
  'counter',
]);
export type PantryZoneFilter = typeof PantryZoneFilter.Type;

export const PantryTabSchema = Schema.Literals(['stock', 'shopping']);
export type PantryTabType = typeof PantryTabSchema.Type;

export const PantryLevelSchema = Schema.Literals(['full', 'mostly', 'half', 'low', 'out']);
export const MealVoteSchema = Schema.Literals(['yes', 'no', 'craving']);
export const BlueprintPhaseSchema = Schema.Literals(['cut', 'recomp', 'bulk', 'maintain']);
export const CatalogStatusSchema = Schema.Literals(['loading', 'ready', 'error']);

export const PantryStorageSchema = Schema.Literals(['freezer', 'fridge', 'pantry', 'counter']);
export const PantryMatchStatusSchema = Schema.Literals(['verified', 'needs-review', 'custom']);
export const MealSlotSchema = Schema.Literals(['breakfast', 'lunch', 'dinner', 'snack']);
export const MealSourceSchema = Schema.Literals(['photo', 'agent', 'manual', 'recipe']);
export const ShoppingAisleSchema = Schema.Literals([
  'produce',
  'meat',
  'dairy',
  'pantry',
  'frozen',
  'bakery',
  'other',
]);

export const UndoMealPayload = Schema.Struct({
  id: Schema.String,
  spaceId: Schema.String,
  profileId: Schema.String,
  date: Schema.String,
  mealSlot: MealSlotSchema,
  title: Schema.String,
  notes: Schema.String,
  kcal: Schema.Number,
  proteinG: Schema.Number,
  carbsG: Schema.Number,
  fatG: Schema.Number,
  source: MealSourceSchema,
});

export const UndoPantryPayload = Schema.Struct({
  id: Schema.String,
  spaceId: Schema.String,
  itemId: Schema.String,
  displayName: Schema.String,
  rawInput: Schema.String,
  storage: PantryStorageSchema,
  amount: Schema.Number,
  unit: Schema.String,
  level: PantryLevelSchema,
  matchStatus: PantryMatchStatusSchema,
  suggestedItemId: Schema.NullOr(Schema.String),
  suggestedName: Schema.NullOr(Schema.String),
  confidence: Schema.NullOr(Schema.Number),
  addedBy: Schema.String,
  useBy: Schema.NullOr(Schema.String),
});

export const UndoShoppingPayload = Schema.Struct({
  id: Schema.String,
  spaceId: Schema.String,
  name: Schema.String,
  quantity: Schema.String,
  aisle: ShoppingAisleSchema,
  checked: Schema.Boolean,
  note: Schema.String,
  addedBy: Schema.String,
});

export const UndoSnapshotSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal('meal-log'),
    label: Schema.String,
    meal: UndoMealPayload,
  }),
  Schema.Struct({
    kind: Schema.Literal('pantry-item'),
    label: Schema.String,
    item: UndoPantryPayload,
  }),
  Schema.Struct({
    kind: Schema.Literal('shopping-item'),
    label: Schema.String,
    item: UndoShoppingPayload,
  }),
]);
export type UndoSnapshotType = typeof UndoSnapshotSchema.Type;

export const FondCatalogSchema = Schema.declare(CatalogTypes.isFondCatalogPayload);

export const FondMessage = UiSchema.TaggedEnum({
  SelectedProfile: { profileId: Schema.String },
  SyncedActiveProfile: { profileId: Schema.String },
  SelectedZone: { zone: PantryZoneFilter },
  SelectedPantryTab: { tab: PantryTabSchema },
  UpdatedCaptureText: { text: Schema.String },
  SubmittedPantryLines: {},
  PantryAddFinished: { addedCount: Schema.Number, error: Schema.NullOr(Schema.String) },
  ConfirmedPantryMatch: {
    id: Schema.String,
    suggestedItemId: Schema.String,
    suggestedName: Schema.String,
  },
  KeptCustomPantryItem: { id: Schema.String },
  SetPantryLevel: { id: Schema.String, level: PantryLevelSchema },
  RemovedPantryItem: { id: Schema.String },
  UpdatedShoppingDraft: { value: Schema.String },
  SubmittedShoppingLines: {},
  ShoppingAddFinished: { addedCount: Schema.Number, error: Schema.NullOr(Schema.String) },
  ToggledShoppingItem: { id: Schema.String, checked: Schema.Boolean },
  RemovedShoppingItem: { id: Schema.String },
  ClickedMoveCheckedToPantry: {},
  ShoppingMoveFinished: { movedCount: Schema.Number, error: Schema.NullOr(Schema.String) },
  ClickedClearCheckedShopping: {},
  RequestedCatalogReload: {},
  CatalogLoaded: { catalog: FondCatalogSchema },
  CatalogFailed: { error: Schema.String },
  RequestedSeed: {},
  SeedFinished: { error: Schema.NullOr(Schema.String) },
  ToggledCheckinHabit: {
    field: Schema.Literals(['proteinHit', 'kcalHit', 'creatine', 'workoutDone', 'zone2Done']),
    value: Schema.Boolean,
  },
  UpdatedWeightDraft: { value: Schema.String },
  UpdatedStepsDraft: { value: Schema.String },
  SavedCheckinForm: {},
  CastMealVote: { recipeId: Schema.String, vote: MealVoteSchema },
  DeletedMealLog: { id: Schema.String },
  ClickedUndo: {},
  DismissedUndo: {},
  DismissedRejection: { reason: Schema.String },
  ToggledAddMember: { open: Schema.Boolean },
  UpdatedNewMemberName: { value: Schema.String },
  UpdatedNewMemberKcal: { value: Schema.String },
  UpdatedNewMemberProtein: { value: Schema.String },
  UpdatedNewMemberProgram: { value: Schema.String },
  SubmittedNewMember: {},
  AccountLoaded: {
    user: Schema.Option(AuthTypes.AuthUser),
    household: Schema.Option(AuthTypes.HouseholdInfo),
  },
  ClickedSignIn: {},
  ClickedSignOut: {},
  AccountSignedOut: {},
  UpdatedInviteCodeDraft: { value: Schema.String },
  SubmittedJoinHousehold: {},
  AccountJoinSucceeded: { organizationId: Schema.String },
  AccountJoinFailed: { error: Schema.String },
});

export type FondMessageType = typeof FondMessage.Type;

export const FondModel = Schema.Struct({
  activeProfileId: Schema.String,
  zoneFilter: PantryZoneFilter,
  pantryTab: PantryTabSchema,
  captureText: Schema.String,
  addingPantry: Schema.Boolean,
  pantryAddError: Schema.NullOr(Schema.String),
  shoppingDraft: Schema.String,
  addingShopping: Schema.Boolean,
  movingShopping: Schema.Boolean,
  shoppingError: Schema.NullOr(Schema.String),
  shoppingBanner: Schema.NullOr(Schema.String),
  catalogStatus: CatalogStatusSchema,
  catalogError: Schema.NullOr(Schema.String),
  catalog: FondCatalogSchema,
  seeding: Schema.Boolean,
  seedError: Schema.NullOr(Schema.String),
  weightDraft: Schema.NullOr(Schema.String),
  stepsDraft: Schema.NullOr(Schema.String),
  biometricsError: Schema.NullOr(Schema.String),
  biometricsSaved: Schema.NullOr(Schema.String),
  addingMember: Schema.Boolean,
  newMemberName: Schema.String,
  newMemberKcal: Schema.String,
  newMemberProtein: Schema.String,
  newMemberProgramId: Schema.String,
  memberError: Schema.NullOr(Schema.String),
  memberFormError: Schema.NullOr(Schema.String),
  accountLoading: Schema.Boolean,
  accountUser: Schema.Option(AuthTypes.AuthUser),
  householdInfo: Schema.Option(AuthTypes.HouseholdInfo),
  signingOut: Schema.Boolean,
  inviteCodeDraft: Schema.String,
  joiningHousehold: Schema.Boolean,
  joinHouseholdError: Schema.NullOr(Schema.String),
  joinHouseholdSuccess: Schema.NullOr(Schema.String),
  undoBanner: Schema.NullOr(UndoSnapshotSchema),
  dismissedRejection: Schema.NullOr(Schema.String),
});

export type FondModelType = typeof FondModel.Type;

export const initialFondModel: FondModelType = {
  activeProfileId: '',
  zoneFilter: 'all',
  pantryTab: 'stock',
  captureText: '',
  addingPantry: false,
  pantryAddError: null,
  shoppingDraft: '',
  addingShopping: false,
  movingShopping: false,
  shoppingError: null,
  shoppingBanner: null,
  catalogStatus: 'loading',
  catalogError: null,
  catalog: CatalogTypes.FALLBACK_CATALOG satisfies FondCatalogPayload,
  seeding: false,
  seedError: null,
  weightDraft: null,
  stepsDraft: null,
  biometricsError: null,
  biometricsSaved: null,
  addingMember: false,
  newMemberName: '',
  newMemberKcal: '2000',
  newMemberProtein: '150',
  newMemberProgramId: 'shred-upper-lower-4day',
  memberError: null,
  memberFormError: null,
  accountLoading: true,
  accountUser: Option.none(),
  householdInfo: Option.none(),
  signingOut: false,
  inviteCodeDraft: '',
  joiningHousehold: false,
  joinHouseholdError: null,
  joinHouseholdSuccess: null,
  undoBanner: null,
  dismissedRejection: null,
};
