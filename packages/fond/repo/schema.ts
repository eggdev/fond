import type {
  BlueprintPhase,
  HouseholdRole,
  MealLogSource,
  MealSlot,
  MealVoteChoice,
  PantryLevel,
  PantryMatchStatus,
  PantryStorage,
  ShoppingAisle,
} from '@repo/fond/contract/fond';
import { Schema } from 'effect';

const PantryStorageSchema = Schema.Literals(['freezer', 'fridge', 'pantry', 'counter']);
const PantryLevelSchema = Schema.Literals(['full', 'mostly', 'half', 'low', 'out']);
const PantryMatchStatusSchema = Schema.Literals(['verified', 'needs-review', 'custom']);
const HouseholdRoleSchema = Schema.Literals(['owner', 'member']);
const BlueprintPhaseSchema = Schema.Literals(['cut', 'recomp', 'bulk', 'maintain']);
const MealVoteChoiceSchema = Schema.Literals(['yes', 'no', 'craving']);
const MealSlotSchema = Schema.Literals(['breakfast', 'lunch', 'dinner', 'snack']);
const MealLogSourceSchema = Schema.Literals(['photo', 'agent', 'manual', 'recipe']);
const ShoppingAisleSchema = Schema.Literals([
  'produce',
  'meat',
  'dairy',
  'pantry',
  'frozen',
  'bakery',
  'other',
]);

/** Raw SQLite row shape for `pantry_item`. */
export const PantryItemDbRow = Schema.Struct({
  id: Schema.String,
  organization_id: Schema.String,
  space_id: Schema.String,
  item_id: Schema.String,
  display_name: Schema.String,
  raw_input: Schema.String,
  storage: PantryStorageSchema,
  amount: Schema.Number,
  unit: Schema.String,
  level: PantryLevelSchema,
  match_status: PantryMatchStatusSchema,
  suggested_item_id: Schema.NullOr(Schema.String),
  suggested_name: Schema.NullOr(Schema.String),
  confidence: Schema.NullOr(Schema.Number),
  added_by: Schema.String,
  use_by: Schema.NullOr(Schema.String),
  created_at: Schema.Number,
  updated_at: Schema.Number,
});
export type PantryItemDbRow = typeof PantryItemDbRow.Type;

export type PantryItemRow = {
  readonly id: string;
  readonly organizationId: string;
  readonly spaceId: string;
  readonly itemId: string;
  readonly displayName: string;
  readonly rawInput: string;
  readonly storage: PantryStorage;
  readonly amount: number;
  readonly unit: string;
  readonly level: PantryLevel;
  readonly matchStatus: PantryMatchStatus;
  readonly suggestedItemId: string | null;
  readonly suggestedName: string | null;
  readonly confidence: number | null;
  readonly addedBy: string;
  readonly useBy: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
};

/** Raw SQLite row shape for `household_profile`. */
export const HouseholdProfileDbRow = Schema.Struct({
  id: Schema.String,
  organization_id: Schema.String,
  space_id: Schema.String,
  name: Schema.String,
  role: HouseholdRoleSchema,
  initials: Schema.String,
  color_slot: Schema.Number,
  phase: BlueprintPhaseSchema,
  kcal_target: Schema.Number,
  protein_target: Schema.Number,
  carbs_target: Schema.Number,
  fat_target: Schema.Number,
  training_kcal_target: Schema.Number,
  rest_kcal_target: Schema.Number,
  steps_daily: Schema.Number,
  program_id: Schema.String,
  avoid_list_json: Schema.String,
  setup_complete: Schema.Number,
  created_at: Schema.Number,
  updated_at: Schema.Number,
});
export type HouseholdProfileDbRow = typeof HouseholdProfileDbRow.Type;

export type HouseholdProfileRow = {
  readonly id: string;
  readonly organizationId: string;
  readonly spaceId: string;
  readonly name: string;
  readonly role: HouseholdRole;
  readonly initials: string;
  readonly colorSlot: number;
  readonly phase: BlueprintPhase;
  readonly kcalTarget: number;
  readonly proteinTarget: number;
  readonly carbsTarget: number;
  readonly fatTarget: number;
  readonly trainingKcalTarget: number;
  readonly restKcalTarget: number;
  readonly stepsDaily: number;
  readonly programId: string;
  readonly avoidList: ReadonlyArray<string>;
  readonly setupComplete: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
};

/** Raw SQLite row shape for `daily_checkin`. */
export const DailyCheckinDbRow = Schema.Struct({
  id: Schema.String,
  organization_id: Schema.String,
  space_id: Schema.String,
  profile_id: Schema.String,
  date: Schema.String,
  weight_lb: Schema.NullOr(Schema.Number),
  steps: Schema.NullOr(Schema.Number),
  protein_hit: Schema.Number,
  kcal_hit: Schema.Number,
  creatine: Schema.Number,
  sleep_hours: Schema.NullOr(Schema.Number),
  workout_done: Schema.Number,
  zone2_done: Schema.Number,
  updated_at: Schema.Number,
});
export type DailyCheckinDbRow = typeof DailyCheckinDbRow.Type;

export type DailyCheckinRow = {
  readonly id: string;
  readonly organizationId: string;
  readonly spaceId: string;
  readonly profileId: string;
  readonly date: string;
  readonly weightLb: number | null;
  readonly steps: number | null;
  readonly proteinHit: boolean;
  readonly kcalHit: boolean;
  readonly creatine: boolean;
  readonly sleepHours: number | null;
  readonly workoutDone: boolean;
  readonly zone2Done: boolean;
  readonly updatedAt: Date;
};

/** Raw SQLite row shape for `meal_vote`. */
export const MealVoteDbRow = Schema.Struct({
  id: Schema.String,
  organization_id: Schema.String,
  space_id: Schema.String,
  week_of: Schema.String,
  profile_id: Schema.String,
  recipe_id: Schema.String,
  vote: MealVoteChoiceSchema,
  updated_at: Schema.Number,
});
export type MealVoteDbRow = typeof MealVoteDbRow.Type;

export type MealVoteRow = {
  readonly id: string;
  readonly organizationId: string;
  readonly spaceId: string;
  readonly weekOf: string;
  readonly profileId: string;
  readonly recipeId: string;
  readonly vote: MealVoteChoice;
  readonly updatedAt: Date;
};

/** Raw SQLite row shape for `meal_log`. */
export const MealLogDbRow = Schema.Struct({
  id: Schema.String,
  organization_id: Schema.String,
  space_id: Schema.String,
  profile_id: Schema.String,
  date: Schema.String,
  meal_slot: MealSlotSchema,
  title: Schema.String,
  notes: Schema.String,
  kcal: Schema.Number,
  protein_g: Schema.Number,
  carbs_g: Schema.Number,
  fat_g: Schema.Number,
  source: MealLogSourceSchema,
  created_at: Schema.Number,
  updated_at: Schema.Number,
});
export type MealLogDbRow = typeof MealLogDbRow.Type;

export type MealLogRow = {
  readonly id: string;
  readonly organizationId: string;
  readonly spaceId: string;
  readonly profileId: string;
  readonly date: string;
  readonly mealSlot: MealSlot;
  readonly title: string;
  readonly notes: string;
  readonly kcal: number;
  readonly proteinG: number;
  readonly carbsG: number;
  readonly fatG: number;
  readonly source: MealLogSource;
  readonly createdAt: Date;
  readonly updatedAt: Date;
};

/** Raw SQLite row shape for `shopping_list_item`. */
export const ShoppingListItemDbRow = Schema.Struct({
  id: Schema.String,
  organization_id: Schema.String,
  space_id: Schema.String,
  name: Schema.String,
  quantity: Schema.String,
  aisle: ShoppingAisleSchema,
  checked: Schema.Number,
  note: Schema.String,
  added_by: Schema.String,
  created_at: Schema.Number,
  updated_at: Schema.Number,
});
export type ShoppingListItemDbRow = typeof ShoppingListItemDbRow.Type;

export type ShoppingListItemRow = {
  readonly id: string;
  readonly organizationId: string;
  readonly spaceId: string;
  readonly name: string;
  readonly quantity: string;
  readonly aisle: ShoppingAisle;
  readonly checked: boolean;
  readonly note: string;
  readonly addedBy: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
};

export const VitalsSourceSchema = Schema.Literals(['healthkit', 'manual', 'agent']);
export type VitalsSource = typeof VitalsSourceSchema.Type;

/** Raw SQLite row shape for `personal_daily_vitals`. */
export const PersonalDailyVitalsDbRow = Schema.Struct({
  id: Schema.String,
  organization_id: Schema.String,
  user_id: Schema.String,
  date: Schema.String,
  weight_lb: Schema.NullOr(Schema.Number),
  body_fat_pct: Schema.NullOr(Schema.Number),
  steps: Schema.NullOr(Schema.Number),
  active_kcal: Schema.NullOr(Schema.Number),
  resting_kcal: Schema.NullOr(Schema.Number),
  sleep_hours: Schema.NullOr(Schema.Number),
  water_oz: Schema.NullOr(Schema.Number),
  resting_hr_bpm: Schema.NullOr(Schema.Number),
  hrv_ms: Schema.NullOr(Schema.Number),
  creatine_done: Schema.Number,
  workout_done: Schema.Number,
  zone2_done: Schema.Number,
  source: VitalsSourceSchema,
  health_synced_at: Schema.NullOr(Schema.String),
  updated_at: Schema.Number,
});
export type PersonalDailyVitalsDbRow = typeof PersonalDailyVitalsDbRow.Type;

export type PersonalDailyVitalsRow = {
  readonly id: string;
  readonly organizationId: string;
  readonly userId: string;
  readonly date: string;
  readonly weightLb: number | null;
  readonly bodyFatPct: number | null;
  readonly steps: number | null;
  readonly activeKcal: number | null;
  readonly restingKcal: number | null;
  readonly sleepHours: number | null;
  readonly waterOz: number | null;
  readonly restingHrBpm: number | null;
  readonly hrvMs: number | null;
  readonly creatineDone: boolean;
  readonly workoutDone: boolean;
  readonly zone2Done: boolean;
  readonly source: VitalsSource;
  readonly healthSyncedAt: string | null;
  readonly updatedAt: Date;
};

/** Raw SQLite row shape for `personal_workout_session`. */
export const PersonalWorkoutSessionDbRow = Schema.Struct({
  id: Schema.String,
  organization_id: Schema.String,
  user_id: Schema.String,
  date: Schema.String,
  program_id: Schema.String,
  day_key: Schema.String,
  title: Schema.String,
  duration_minutes: Schema.Number,
  active_kcal: Schema.NullOr(Schema.Number),
  sets_json: Schema.String,
  completed_at: Schema.String,
  exported_to_health: Schema.Number,
  updated_at: Schema.Number,
});
export type PersonalWorkoutSessionDbRow = typeof PersonalWorkoutSessionDbRow.Type;

export type PersonalWorkoutSessionRow = {
  readonly id: string;
  readonly organizationId: string;
  readonly userId: string;
  readonly date: string;
  readonly programId: string;
  readonly dayKey: string;
  readonly title: string;
  readonly durationMinutes: number;
  readonly activeKcal: number | null;
  readonly setsJson: string;
  readonly completedAt: string;
  readonly exportedToHealth: boolean;
  readonly updatedAt: Date;
};

/** Raw SQLite row shape for `meal_plan_slot`. */
export const MealPlanSlotDbRow = Schema.Struct({
  id: Schema.String,
  organization_id: Schema.String,
  space_id: Schema.String,
  week_of: Schema.String,
  day_key: Schema.String,
  meal_slot: MealSlotSchema,
  recipe_id: Schema.String,
  servings: Schema.Number,
  assigned_by: Schema.String,
  updated_at: Schema.Number,
});
export type MealPlanSlotDbRow = typeof MealPlanSlotDbRow.Type;

export type MealPlanSlotRow = {
  readonly id: string;
  readonly organizationId: string;
  readonly spaceId: string;
  readonly weekOf: string;
  readonly dayKey: string;
  readonly mealSlot: MealSlot;
  readonly recipeId: string;
  readonly servings: number;
  readonly assignedBy: string;
  readonly updatedAt: Date;
};
