import * as CatalogTypes from '@features/fond/model/catalog-types';
import type { FondCatalogPayload } from '@features/fond/model/catalog-types';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const FondTab = Schema.Literals(['pantry', 'today', 'meals', 'train']);
export type FondTab = typeof FondTab.Type;

export const PantryZoneFilter = Schema.Literals([
  'all',
  'review',
  'freezer',
  'fridge',
  'pantry',
  'counter',
]);
export type PantryZoneFilter = typeof PantryZoneFilter.Type;

export const PantryLevelSchema = Schema.Literals(['full', 'mostly', 'half', 'low', 'out']);
export const MealVoteSchema = Schema.Literals(['yes', 'no', 'craving']);
export const BlueprintPhaseSchema = Schema.Literals(['cut', 'recomp', 'bulk', 'maintain']);
export const CatalogStatusSchema = Schema.Literals(['loading', 'ready', 'error']);

export const FondCatalogSchema = Schema.declare(CatalogTypes.isFondCatalogPayload);

export const FondMessage = UiSchema.TaggedEnum({
  SelectedTab: { tab: FondTab },
  SelectedProfile: { profileId: Schema.String },
  SelectedZone: { zone: PantryZoneFilter },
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
  ToggledAddMember: { open: Schema.Boolean },
  UpdatedNewMemberName: { value: Schema.String },
  UpdatedNewMemberKcal: { value: Schema.String },
  UpdatedNewMemberProtein: { value: Schema.String },
  UpdatedNewMemberProgram: { value: Schema.String },
  SubmittedNewMember: {},
});

export type FondMessageType = typeof FondMessage.Type;

export const FondModel = Schema.Struct({
  activeTab: FondTab,
  activeProfileId: Schema.String,
  zoneFilter: PantryZoneFilter,
  captureText: Schema.String,
  addingPantry: Schema.Boolean,
  pantryAddError: Schema.NullOr(Schema.String),
  catalogStatus: CatalogStatusSchema,
  catalogError: Schema.NullOr(Schema.String),
  catalog: FondCatalogSchema,
  seeding: Schema.Boolean,
  seedError: Schema.NullOr(Schema.String),
  weightDraft: Schema.String,
  stepsDraft: Schema.String,
  addingMember: Schema.Boolean,
  newMemberName: Schema.String,
  newMemberKcal: Schema.String,
  newMemberProtein: Schema.String,
  newMemberProgramId: Schema.String,
  memberFormError: Schema.NullOr(Schema.String),
});

export type FondModelType = typeof FondModel.Type;

export const initialFondModel: FondModelType = {
  activeTab: 'pantry',
  activeProfileId: '',
  zoneFilter: 'all',
  captureText: '',
  addingPantry: false,
  pantryAddError: null,
  catalogStatus: 'loading',
  catalogError: null,
  catalog: CatalogTypes.FALLBACK_CATALOG satisfies FondCatalogPayload,
  seeding: false,
  seedError: null,
  weightDraft: '',
  stepsDraft: '',
  addingMember: false,
  newMemberName: '',
  newMemberKcal: '2000',
  newMemberProtein: '150',
  newMemberProgramId: 'shred-upper-lower-4day',
  memberFormError: null,
};
