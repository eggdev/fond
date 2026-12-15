export type TabId = "meals" | "today" | "train" | "kitchen";
export type ProfileId = string;
export type ProfilePhase = "cut" | "recomp" | "maintain" | "strength";

export interface Profile {
  id: string;
  name: string;
  role: "owner" | "member";
  avatar_color: string;
  initials: string;
  setup_complete: boolean;
  blueprint: {
    start_date: string;
    duration_days: number;
    phase: ProfilePhase;
    goals: {
      deficit_kcal_range: [number, number];
      weekly_loss_pct_range: [number, number];
      protein_g_per_lb: number;
      lifts_per_week: number;
      zone2_per_week: number;
      steps_daily: number;
      steps_stretch: number;
      sleep_hours_range: [number, number];
      creatine_g: number;
    };
  };
  nutrition: {
    targets: { kcal: number; protein: number; carbs?: number; fat?: number };
    training_day_targets?: { kcal: number; protein: number; carbs?: number; fat?: number };
    rest_day_targets?: { kcal: number; protein: number; carbs?: number; fat?: number };
    portion: number;
    avoid: string[];
    allergies: string[];
    cuisines?: string[];
    training_days: string[];
  };
  fitness: {
    program_id: string;
    training_days: string[];
    zone2_days: string[];
  };
}

export interface ProgramMeta {
  id: string;
  name: string;
  description: string;
  training_days: string[];
  zone2_days: string[];
}

export interface ProfilesResponse {
  profiles: Profile[];
  programs: ProgramMeta[];
}

export interface ProfileMutationPayload {
  name?: string;
  avatar_color?: string;
  phase?: ProfilePhase;
  program_id?: string;
  kcal?: number;
  protein?: number;
  training_kcal?: number;
  rest_kcal?: number;
  portion?: number;
  avoid?: string[];
  allergies?: string[];
  steps_daily?: number;
  sleep_min?: number;
  sleep_max?: number;
  creatine_g?: number;
  setup_complete?: boolean;
}

export interface ProfileMutationResponse {
  ok: boolean;
  profile: Profile;
  profiles: Profile[];
}

export interface ProfileDeleteResponse {
  ok: boolean;
  profiles: Profile[];
}

export interface HealthResponse {
  ok: boolean;
  service?: string;
  timestamp?: string;
  tailnet_host?: string | null;
  port?: number | null;
}

export interface HouseholdMember {
  id: string;
  name: string;
  initials?: string;
  avatar_color?: string;
  portion?: number;
  role?: "owner" | "member" | string;
}

export interface PillarItem {
  id?: string;
  label: string;
  target?: string;
  value?: string;
  done: boolean;
}

export interface TodayScore {
  completed: number;
  total: number;
  pillars: PillarItem[];
}

export interface WeightPoint {
  date: string;
  weight_lb?: number | null;
}

export interface WeightTrend {
  latest_lb?: number | null;
  avg_7d_lb?: number | null;
  prev_7d_lb?: number | null;
  weekly_delta_lb?: number | null;
  weekly_delta_pct?: number | null;
  status?: string;
  advice?: string;
  history?: WeightPoint[];
}

export interface CheckinEntry {
  date?: string;
  weight_lb?: number | null;
  steps?: number | null;
  sleep_hours?: number | null;
  creatine?: boolean;
  workout_done?: boolean;
  zone2_done?: boolean;
  notes?: string;
}

export interface CheckinPayload {
  profile_id?: string;
  date?: string;
  weight_lb?: number;
  steps?: number;
  sleep_hours?: number;
  creatine: boolean;
  workout_done: boolean;
  zone2_done: boolean;
  notes: string;
}

export interface CutSafetyAlertObject {
  name?: string;
  exercise_name?: string;
  exercise_id?: string;
  message?: string;
  cue?: string;
  drop_pct?: number;
}

export type CutSafetyAlert = string | CutSafetyAlertObject;

export interface TodayWorkoutSummary {
  weekday?: string;
  day_id?: string;
  title?: string;
  kind?: string;
  minutes?: number;
}

export interface BlueprintSummary {
  today: string;
  profile_id?: string;
  config?: {
    duration_days?: number;
    program_id?: string;
    phase?: ProfilePhase;
  };
  day_number: number;
  days_remaining: number;
  progress_pct: number;
  today_checkin?: CheckinEntry | null;
  today_score?: TodayScore;
  weight_trend?: WeightTrend;
  recent_checkins?: CheckinEntry[];
  today_workout?: TodayWorkoutSummary | null;
  cut_safety_alerts?: CutSafetyAlert[];
  members?: HouseholdMember[];
  calendar_url?: string;
}

export interface CheckinResponse {
  checkin?: CheckinEntry;
  blueprint?: BlueprintSummary;
}

export interface ExerciseProgression {
  status?: "new" | "building" | "ready_to_increase" | "regression_alert" | string;
  increment_lb?: number | null;
  target_sets?: number | null;
  last_weight_lb?: number | null;
  last_reps?: number[] | string | null;
  last_date?: string | null;
  recommended_weight_lb?: number | null;
  recommended_reps?: number[] | string | number | null;
  cue?: string | null;
}

export interface ProgramExercise {
  id: string;
  name: string;
  sets?: number;
  rep_min?: number;
  rep_max?: number;
  progression?: ExerciseProgression;
}

export interface ProgramDay {
  weekday: string;
  day_id?: string;
  title?: string;
  kind?: string;
  minutes?: number;
  optional?: boolean;
  player_url?: string;
  peloton_url?: string;
  exercises?: ProgramExercise[];
}

export interface ProgramPayload {
  profile_id?: string;
  program_id?: string;
  name?: string;
  description?: string;
  training_days?: string[];
  zone2_days?: string[];
  cut_safety_alerts?: CutSafetyAlert[];
  days: ProgramDay[];
}

export interface LiftPayload {
  profile_id?: string;
  exercise_id: string;
  weight_lb: number;
  reps: string;
  date?: string;
  rpe?: number;
  note?: string;
}

export interface LiftResponse {
  logged?: Record<string, unknown>;
  progression?: ExerciseProgression;
  program?: ProgramPayload;
}

export interface MacroValues {
  kcal?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  fiber?: number;
  target_kcal?: number;
  target_protein?: number;
}

export interface RecipeIngredientObject {
  name?: string;
  item?: string;
  amount_text?: string;
  amount?: number | string;
  unit?: string;
}

export type RecipeIngredient = string | RecipeIngredientObject;
export type RecipeStep = string | { text?: string };

export interface Recipe {
  id: string;
  name: string;
  title?: string;
  meals?: string[];
  minutes?: number;
  cuisine?: string;
  protein_type?: string;
  kcal?: number;
  protein?: number;
  protein_g?: number;
  carbs?: number;
  fat?: number;
  fiber?: number;
  pantry_share?: number | null;
  rating?: number | null;
  is_autopilot?: boolean;
  why?: string;
  ingredients?: RecipeIngredient[];
  steps?: RecipeStep[];
}

export interface RecipesResponse {
  recipes: Recipe[];
  count?: number;
}

export type VoteValue = boolean | "keep" | "approved" | "yes" | "ok" | string | null | undefined;

export interface BallotMealSlot {
  meal: string;
  recipe?: string | null;
  title?: string | null;
  out?: string | null;
  flex?: boolean;
  leftovers?: boolean | string;
  kind?: string;
  autopilot?: boolean;
  minutes?: number;
  cuisine?: string;
  why?: string;
  votes?: Record<string, VoteValue>;
  portions?: Record<string, number>;
  per_serving?: MacroValues;
  member_nutrition?: Record<string, MacroValues>;
  alternatives?: Recipe[];
}

export interface BallotDay {
  date: string;
  weekday: string;
  label?: string;
  day_type?: string;
  workout?: TodayWorkoutSummary | null;
  totals?: Record<string, MacroValues>;
  meals: BallotMealSlot[];
}

export interface WeeklyMemberStats {
  avg_kcal?: number;
  target_kcal?: number;
  avg_protein?: number;
  target_protein?: number;
}

export interface GroceryItem {
  item?: string;
  name?: string;
  text?: string;
  section?: string;
  checked?: boolean;
}

export interface BallotWarningObject {
  where?: string;
  rule?: string;
  message?: string;
}

export type BallotWarning = string | BallotWarningObject;

export interface BallotCravingPin {
  member?: string;
  text: string;
}

export interface Ballot {
  start: string;
  end?: string;
  shop?: string;
  status: "draft" | "finalized" | string;
  members?: HouseholdMember[];
  days: BallotDay[];
  weekly?: {
    flex_used?: number;
    flex_allowed?: number;
    members?: Record<string, WeeklyMemberStats>;
  };
  grocery_preview?: GroceryItem[];
  warnings?: BallotWarning[];
  cravings?: BallotCravingPin[];
  plan_dir?: string;
}

export interface BallotVotePayload {
  date: string;
  meal: string;
  member: string;
  action: "keep" | "swap" | "flex" | "leftovers" | "portion";
  recipe?: string;
  out?: string;
  leftovers?: boolean;
  portions?: Record<string, number>;
}

export interface CravingResponse {
  ok?: boolean;
  matches?: Recipe[];
  ballot?: Ballot;
}

export interface FinalizeResponse {
  ok?: boolean;
  ballot?: Ballot;
  files?: Record<string, string>;
  calendar_url?: string;
}

export interface GroceryCheckResponse {
  item?: string;
  checked?: boolean;
  grocery_preview?: GroceryItem[];
  ballot?: Ballot;
}

export interface PantryLot {
  name?: string;
  item?: string;
  amount_text?: string;
  storage?: string;
  use_by?: string;
  status?: string;
}

export type PantryOutItem = string | { name?: string; item?: string };

export interface PantrySnapshot {
  lots: PantryLot[];
  out: PantryOutItem[];
  summary?: {
    total?: number;
    expiring_soon?: number;
  };
}

export interface PantryIntakeEntryObject {
  name?: string;
  item?: string;
  raw?: string;
  amount_text?: string;
  amount?: string | number;
  storage?: string;
}

export type PantryIntakeEntry = string | PantryIntakeEntryObject;

export interface PantryIntakeResponse {
  applied?: boolean;
  entries?: PantryIntakeEntry[];
  applied_lines?: string[];
  pantry?: PantrySnapshot;
}
