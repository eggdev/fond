import { Schema } from 'effect';

const WorkoutArchetypeDbSchema = Schema.Literals([
  'lower_strength',
  'upper_push_pull',
  'flow_mobility',
  'posterior_conditioning',
  'peloton_ride',
  'pilates_core',
]);

const QueuedWorkoutStatusDbSchema = Schema.Literals(['queued', 'active', 'completed', 'skipped']);
const LivePlaybackStatusDbSchema = Schema.Literals(['ready', 'playing', 'paused', 'finished']);
const ControllerDeviceDbSchema = Schema.Literals(['phone', 'peloton', 'tablet', 'web']);

export const HouseholdEquipmentDbRow = Schema.Struct({
  id: Schema.String,
  organization_id: Schema.String,
  space_id: Schema.String,
  item: Schema.String,
  count: Schema.Number,
  weights_json: Schema.String,
  note: Schema.String,
  updated_at: Schema.Number,
});
export type HouseholdEquipmentDbRow = typeof HouseholdEquipmentDbRow.Type;

export type HouseholdEquipmentRow = {
  readonly id: string;
  readonly organizationId: string;
  readonly spaceId: string;
  readonly item: string;
  readonly count: number;
  readonly weightsJson: string;
  readonly note: string;
  readonly updatedAt: Date;
};

export const QueuedWorkoutDbRow = Schema.Struct({
  id: Schema.String,
  organization_id: Schema.String,
  user_id: Schema.String,
  date: Schema.String,
  archetype: WorkoutArchetypeDbSchema,
  title: Schema.String,
  duration_minutes: Schema.Number,
  status: QueuedWorkoutStatusDbSchema,
  shortened: Schema.Number,
  plan_json: Schema.String,
  constraints_json: Schema.String,
  updated_at: Schema.Number,
});
export type QueuedWorkoutDbRow = typeof QueuedWorkoutDbRow.Type;

export type QueuedWorkoutRow = {
  readonly id: string;
  readonly organizationId: string;
  readonly userId: string;
  readonly date: string;
  readonly archetype: typeof WorkoutArchetypeDbSchema.Type;
  readonly title: string;
  readonly durationMinutes: number;
  readonly status: typeof QueuedWorkoutStatusDbSchema.Type;
  readonly shortened: boolean;
  readonly planJson: string;
  readonly constraintsJson: string;
  readonly updatedAt: Date;
};

export const WorkoutSessionDbRow = Schema.Struct({
  id: Schema.String,
  organization_id: Schema.String,
  user_id: Schema.String,
  date: Schema.String,
  archetype: WorkoutArchetypeDbSchema,
  title: Schema.String,
  duration_minutes: Schema.Number,
  shortened: Schema.Number,
  plan_json: Schema.String,
  completed_at: Schema.Number,
  exported_to_health: Schema.Number,
  updated_at: Schema.Number,
});
export type WorkoutSessionDbRow = typeof WorkoutSessionDbRow.Type;

export type WorkoutSessionRow = {
  readonly id: string;
  readonly organizationId: string;
  readonly userId: string;
  readonly date: string;
  readonly archetype: typeof WorkoutArchetypeDbSchema.Type;
  readonly title: string;
  readonly durationMinutes: number;
  readonly shortened: boolean;
  readonly planJson: string;
  readonly completedAt: Date;
  readonly exportedToHealth: boolean;
  readonly updatedAt: Date;
};

export const StreakLedgerDbRow = Schema.Struct({
  id: Schema.String,
  organization_id: Schema.String,
  user_id: Schema.String,
  consecutive_scheduled_count: Schema.Number,
  earned_shorten_tokens: Schema.Number,
  total_completed: Schema.Number,
  scheduled_weekdays_json: Schema.String,
  last_evaluated_date: Schema.NullOr(Schema.String),
  completed_dates_json: Schema.String,
  updated_at: Schema.Number,
});
export type StreakLedgerDbRow = typeof StreakLedgerDbRow.Type;

export type StreakLedgerRow = {
  readonly id: string;
  readonly organizationId: string;
  readonly userId: string;
  readonly consecutiveScheduledCount: number;
  readonly earnedShortenTokens: number;
  readonly totalCompleted: number;
  readonly scheduledWeekdaysJson: string;
  readonly lastEvaluatedDate: string | null;
  readonly completedDatesJson: string;
  readonly updatedAt: Date;
};

export const LivePlaybackDbRow = Schema.Struct({
  id: Schema.String,
  organization_id: Schema.String,
  space_id: Schema.String,
  active_user_id: Schema.String,
  queued_workout_id: Schema.String,
  status: LivePlaybackStatusDbSchema,
  step_index: Schema.Number,
  state_json: Schema.String,
  controller_device: ControllerDeviceDbSchema,
  updated_at: Schema.Number,
});
export type LivePlaybackDbRow = typeof LivePlaybackDbRow.Type;

export type LivePlaybackRow = {
  readonly id: string;
  readonly organizationId: string;
  readonly spaceId: string;
  readonly activeUserId: string;
  readonly queuedWorkoutId: string;
  readonly status: typeof LivePlaybackStatusDbSchema.Type;
  readonly stepIndex: number;
  readonly stateJson: string;
  readonly controllerDevice: typeof ControllerDeviceDbSchema.Type;
  readonly updatedAt: Date;
};
