import * as CatalogTypes from '@features/fond/model/catalog-types';
import type { FondCatalogPayload } from '@features/fond/model/catalog-types';
import * as UndoSchemas from '@features/fond/model/fond-undo-schemas';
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
export const AppearanceModeSchema = Schema.Literals(['system', 'light', 'dark']);
export const WeightUnitSchema = Schema.Literals(['lb', 'kg']);
export const VitalsSourceSchema = Schema.Literals(['healthkit', 'manual', 'agent']);
export const MealsFilterSchema = Schema.Literals(['all', 'ready', 'close', 'voted']);
export type MealsFilterType = typeof MealsFilterSchema.Type;
export const PantryStockFilterSchema = Schema.Literals(['in-stock', 'low-out', 'all']);
export type PantryStockFilterType = typeof PantryStockFilterSchema.Type;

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
  SelectedDate: { date: Schema.String },
  RequestedSection: { section: Schema.Literals(['today', 'pantry', 'meals', 'train', 'account']) },
  OpenedVitalsModal: {},
  ClosedVitalsModal: {},
  UpdatedVitalsDraft: { field: Schema.Literals(['sleep', 'water']), value: Schema.String },
  AddedWaterOz: { deltaOz: Schema.Number },
  RequestedHealthSync: { requestAccess: Schema.Boolean },
  HealthSyncFinished: {
    available: Schema.Boolean,
    authorized: Schema.Boolean,
    status: Schema.String,
    syncedDays: Schema.Number,
    error: Schema.NullOr(Schema.String),
  },
  HealthPreferencesApplied: {},
  SelectedAppearance: { mode: AppearanceModeSchema },
  SelectedWeightUnit: { unit: WeightUnitSchema },
  ClickedShareInvite: { inviteCode: Schema.String },
  ShareInviteFinished: { message: Schema.String },
  OpenedEditMeal: { id: Schema.String },
  ClosedEditMeal: {},
  UpdatedMealSlot: { slot: MealSlotSchema },
  UpdatedMealDraft: {
    field: Schema.Literals(['title', 'kcal', 'protein', 'carbs', 'fat', 'notes']),
    value: Schema.String,
  },
  SavedEditMeal: {},
  RepeatedMealLog: { id: Schema.String },
  OpenedProfileEditor: { profileId: Schema.String },
  ClosedProfileEditor: {},
  UpdatedProfilePhase: { phase: BlueprintPhaseSchema },
  UpdatedProfileDraft: {
    field: Schema.Literals([
      'name',
      'trainingKcal',
      'restKcal',
      'protein',
      'carbs',
      'fat',
      'steps',
      'programId',
      'avoids',
    ]),
    value: Schema.String,
  },
  SavedProfileEditor: {},
  RemovedProfile: { profileId: Schema.String },
  UpdatedMealsSearch: { value: Schema.String },
  SelectedMealsFilter: { filter: MealsFilterSchema },
  ToggledHideAvoids: {},
  OpenedRecipeSheet: { recipeId: Schema.String },
  ClosedRecipeSheet: {},
  AdjustedRecipeServings: { delta: Schema.Number },
  AssignedMealPlanDay: {
    recipeId: Schema.String,
    dayKey: Schema.String,
    servings: Schema.Number,
  },
  ClearedMealPlanDay: { id: Schema.String },
  AddedRecipeMissingToShopping: { recipeId: Schema.String, servings: Schema.Number },
  LoggedCookedRecipe: { recipeId: Schema.String },
  UpdatedPantrySearch: { value: Schema.String },
  SelectedPantryStockFilter: { filter: PantryStockFilterSchema },
  ToggledPantryBulk: {},
  QuickAddPantryToShopping: { name: Schema.String, unit: Schema.String, amount: Schema.Number },
  OpenedPantryEditor: { id: Schema.String },
  ClosedPantryEditor: {},
  UpdatedPantryEditorField: {
    field: Schema.Literals(['displayName', 'amount', 'unit', 'useBy']),
    value: Schema.String,
  },
  UpdatedPantryEditorStorage: { storage: PantryStorageSchema },
  UpdatedPantryEditorLevel: { level: PantryLevelSchema },
  SavedPantryEditor: {},
  OpenedShoppingEditor: { id: Schema.String },
  ClosedShoppingEditor: {},
  UpdatedShoppingEditorField: {
    field: Schema.Literals(['name', 'quantity', 'note']),
    value: Schema.String,
  },
  UpdatedShoppingEditorAisle: { aisle: ShoppingAisleSchema },
  SavedShoppingEditor: {},
  AddedPlannedMissingToShopping: {},
  StartedWorkout: { dayKey: Schema.String },
  CancelledWorkout: {},
  ToggledWorkoutSet: { exIndex: Schema.Number, setIndex: Schema.Number },
  AdjustedWorkoutSetWeight: {
    exIndex: Schema.Number,
    setIndex: Schema.Number,
    delta: Schema.Number,
  },
  AdjustedWorkoutSetReps: { exIndex: Schema.Number, setIndex: Schema.Number, delta: Schema.Number },
  TickedWorkoutRestTimer: {},
  AdjustedWorkoutRest: { deltaSeconds: Schema.Number },
  SkippedWorkoutRest: {},
  FinishedWorkout: {},
  CopiedCalendarFeed: { url: Schema.String },
  CopyCalendarFinished: { message: Schema.String },
});

export type FondMessageType = typeof FondMessage.Type;

export const MealEditorDraftSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  slot: MealSlotSchema,
  kcal: Schema.String,
  protein: Schema.String,
  carbs: Schema.String,
  fat: Schema.String,
  notes: Schema.String,
  error: Schema.NullOr(Schema.String),
});
export type MealEditorDraft = typeof MealEditorDraftSchema.Type;

export const ProfileEditorDraftSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  phase: BlueprintPhaseSchema,
  trainingKcal: Schema.String,
  restKcal: Schema.String,
  protein: Schema.String,
  carbs: Schema.String,
  fat: Schema.String,
  steps: Schema.String,
  programId: Schema.String,
  avoids: Schema.String,
  error: Schema.NullOr(Schema.String),
});
export type ProfileEditorDraft = typeof ProfileEditorDraftSchema.Type;

export const MealsUiSchema = Schema.Struct({
  search: Schema.String,
  filter: MealsFilterSchema,
  hideAvoids: Schema.Boolean,
  feedback: Schema.NullOr(Schema.String),
});
export type MealsUiState = typeof MealsUiSchema.Type;

export const RecipeSheetSchema = Schema.Struct({
  recipeId: Schema.String,
  servings: Schema.Number,
});
export type RecipeSheetState = typeof RecipeSheetSchema.Type;

export const PantryUiSchema = Schema.Struct({
  search: Schema.String,
  stockFilter: PantryStockFilterSchema,
  bulkOpen: Schema.Boolean,
});
export type PantryUiState = typeof PantryUiSchema.Type;

export const PantryEditorDraftSchema = Schema.Struct({
  id: Schema.String,
  displayName: Schema.String,
  amount: Schema.String,
  unit: Schema.String,
  storage: PantryStorageSchema,
  level: PantryLevelSchema,
  useBy: Schema.String,
  error: Schema.NullOr(Schema.String),
});
export type PantryEditorDraft = typeof PantryEditorDraftSchema.Type;

export const ShoppingEditorDraftSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  quantity: Schema.String,
  aisle: ShoppingAisleSchema,
  note: Schema.String,
  error: Schema.NullOr(Schema.String),
});
export type ShoppingEditorDraft = typeof ShoppingEditorDraftSchema.Type;

export const WorkoutSetEntrySchema = Schema.Struct({
  weight: Schema.String,
  reps: Schema.String,
  done: Schema.Boolean,
});

export const WorkoutExerciseEntrySchema = Schema.Struct({
  name: Schema.String,
  targetReps: Schema.String,
  restSeconds: Schema.Number,
  sets: Schema.Array(WorkoutSetEntrySchema),
});
export type WorkoutExerciseEntry = typeof WorkoutExerciseEntrySchema.Type;

export const WorkoutRunnerSchema = Schema.Struct({
  programId: Schema.String,
  dayKey: Schema.String,
  dayId: Schema.String,
  title: Schema.String,
  restSecondsLeft: Schema.Number,
  restRunning: Schema.Boolean,
  exercises: Schema.Array(WorkoutExerciseEntrySchema),
  error: Schema.NullOr(Schema.String),
});
export type WorkoutRunnerState = typeof WorkoutRunnerSchema.Type;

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
  undoBanner: Schema.NullOr(UndoSchemas.UndoSnapshotSchema),
  dismissedRejection: Schema.NullOr(Schema.String),
  selectedDate: Schema.NullOr(Schema.String),
  appearance: AppearanceModeSchema,
  weightUnit: WeightUnitSchema,
  healthAvailable: Schema.Boolean,
  healthAuthorized: Schema.Boolean,
  healthStatusLabel: Schema.String,
  syncingHealth: Schema.Boolean,
  healthSyncBanner: Schema.NullOr(Schema.String),
  healthSyncError: Schema.NullOr(Schema.String),
  shareBanner: Schema.NullOr(Schema.String),
  vitalsModalOpen: Schema.Boolean,
  vitalsSleepDraft: Schema.NullOr(Schema.String),
  vitalsWaterDraft: Schema.NullOr(Schema.String),
  mealEditor: Schema.NullOr(MealEditorDraftSchema),
  profileEditor: Schema.NullOr(ProfileEditorDraftSchema),
  mealsUi: MealsUiSchema,
  recipeSheet: Schema.NullOr(RecipeSheetSchema),
  pantryUi: PantryUiSchema,
  pantryEditor: Schema.NullOr(PantryEditorDraftSchema),
  shoppingEditor: Schema.NullOr(ShoppingEditorDraftSchema),
  workoutRunner: Schema.NullOr(WorkoutRunnerSchema),
  trainBanner: Schema.NullOr(Schema.String),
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
  selectedDate: null,
  appearance: 'system',
  weightUnit: 'lb',
  healthAvailable: false,
  healthAuthorized: false,
  healthStatusLabel: 'unavailable',
  syncingHealth: false,
  healthSyncBanner: null,
  healthSyncError: null,
  shareBanner: null,
  vitalsModalOpen: false,
  vitalsSleepDraft: null,
  vitalsWaterDraft: null,
  mealEditor: null,
  profileEditor: null,
  mealsUi: { search: '', filter: 'all', hideAvoids: true, feedback: null },
  recipeSheet: null,
  pantryUi: { search: '', stockFilter: 'in-stock', bulkOpen: false },
  pantryEditor: null,
  shoppingEditor: null,
  workoutRunner: null,
  trainBanner: null,
};
