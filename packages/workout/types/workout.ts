import * as BikeTelemetry from '@repo/workout/types/bike-telemetry';
import * as HeartRateTypes from '@repo/workout/types/heart-rate';
import { Schema } from 'effect';

export const HouseholdMemberRoleSchema = Schema.Literals(['owner', 'member', 'child']);
export type HouseholdMemberRole = typeof HouseholdMemberRoleSchema.Type;

export const ExerciseKindSchema = Schema.Literals([
  'balance',
  'breath',
  'cardio',
  'mobility',
  'power',
  'rest',
  'skill',
  'strength',
  'stretch',
  'yoga_pose',
]);
export type ExerciseKind = typeof ExerciseKindSchema.Type;

export const RegionSchema = Schema.Literals(['core', 'full', 'lower', 'upper']);
export type Region = typeof RegionSchema.Type;

export const ExerciseFitSchema = Schema.Literals([
  'warm_up',
  'flow',
  'circuit',
  'strength_sets',
  'conditioning',
  'hold_sequence',
  'cool_down',
]);
export type ExerciseFit = typeof ExerciseFitSchema.Type;

export const BlockKindSchema = Schema.Literals([
  'warm_up',
  'flow',
  'circuit',
  'strength_sets',
  'conditioning',
  'hold_sequence',
  'cool_down',
  'ride',
]);
export type BlockKind = typeof BlockKindSchema.Type;

export const SideModeSchema = Schema.Literals(['alternating', 'both', 'either', 'one_then_other']);
export type SideMode = typeof SideModeSchema.Type;

export const PlanItemSidesSchema = Schema.Literals(['both', 'each', 'alternating']);
export type PlanItemSides = typeof PlanItemSidesSchema.Type;

export const DoseModeSchema = Schema.Literals([
  'calories',
  'distance',
  'hold',
  'reps',
  'work_time',
]);
export type DoseMode = typeof DoseModeSchema.Type;

export const ImpactLevelSchema = Schema.Literals(['none', 'low', 'high']);
export type ImpactLevel = typeof ImpactLevelSchema.Type;

export const IntensityLevelSchema = Schema.Literals([1, 2, 3]);
export type IntensityLevel = typeof IntensityLevelSchema.Type;

export const SkillLevelSchema = Schema.Literals([1, 2, 3]);
export type SkillLevel = typeof SkillLevelSchema.Type;

export const ConfidenceLevelSchema = Schema.Literals(['high', 'medium', 'low']);
export type ConfidenceLevel = typeof ConfidenceLevelSchema.Type;

export const AnimationStatusSchema = Schema.Literals(['done', 'approximate', 'none']);
export type AnimationStatus = typeof AnimationStatusSchema.Type;

export const BodyPositionSchema = Schema.Literals([
  'standing',
  'deep_squat',
  'kneeling',
  'all_fours',
  'plank',
  'side_plank',
  'downward_dog',
  'seated',
  'supine',
  'prone',
  'side_lying',
  'hanging',
  'support',
  'inverted',
  'on_bench',
  'on_machine',
  'other',
]);
export type BodyPosition = typeof BodyPositionSchema.Type;

export const WorkoutArchetypeSchema = Schema.Literals([
  'lower_strength',
  'upper_push_pull',
  'flow_mobility',
  'posterior_conditioning',
  'peloton_ride',
  'pilates_core',
]);
export type WorkoutArchetype = typeof WorkoutArchetypeSchema.Type;

export const RideClassStyleSchema = Schema.Literals([
  'zone2_base',
  'vo2_4x4',
  'intervals',
  'climbs',
  'endurance',
  'hills_and_sprints',
  'recovery',
]);
export type RideClassStyle = typeof RideClassStyleSchema.Type;

export const RideSegmentTypeSchema = Schema.Literals([
  'warm_up',
  'flat',
  'climb',
  'sprint',
  'recovery',
  'cool_down',
]);
export type RideSegmentType = typeof RideSegmentTypeSchema.Type;

export const RidePositionSchema = Schema.Literals(['seated', 'standing']);
export type RidePosition = typeof RidePositionSchema.Type;

export const RideEffortSchema = Schema.Literals(['easy', 'moderate', 'hard', 'all_out']);
export type RideEffort = typeof RideEffortSchema.Type;

export const ConditioningFormatSchema = Schema.Literals(['amrap', 'for_time', 'emom', 'intervals']);
export type ConditioningFormat = typeof ConditioningFormatSchema.Type;

export const EquipmentItemSpecSchema = Schema.Struct({
  count: Schema.Int,
  weightsLb: Schema.optional(Schema.Array(Schema.Number)),
  note: Schema.optional(Schema.String),
});
export type EquipmentItemSpec = typeof EquipmentItemSpecSchema.Type;

export const HouseholdEquipmentSchema = Schema.Record(Schema.String, EquipmentItemSpecSchema);
export type HouseholdEquipment = typeof HouseholdEquipmentSchema.Type;

export const EquipmentRequirementSchema = Schema.Struct({
  item: Schema.String,
  count: Schema.Int,
});
export type EquipmentRequirement = typeof EquipmentRequirementSchema.Type;

export const RangeTupleSchema = Schema.Tuple([Schema.Number, Schema.Number]);
export type RangeTuple = typeof RangeTupleSchema.Type;

export const TypicalDoseSchema = Schema.Struct({
  reps: Schema.optional(RangeTupleSchema),
  holdS: Schema.optional(RangeTupleSchema),
  workS: Schema.optional(RangeTupleSchema),
  distanceM: Schema.optional(RangeTupleSchema),
  calories: Schema.optional(RangeTupleSchema),
});
export type TypicalDose = typeof TypicalDoseSchema.Type;

export const ExerciseTargetsSchema = Schema.Struct({
  primary: Schema.Array(Schema.String),
  secondary: Schema.Array(Schema.String),
});
export type ExerciseTargets = typeof ExerciseTargetsSchema.Type;

export const ExerciseAnimationSchema = Schema.Struct({
  status: AnimationStatusSchema,
  motionId: Schema.NullOr(Schema.String),
});
export type ExerciseAnimation = typeof ExerciseAnimationSchema.Type;

export const SanitizedExerciseSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  kind: ExerciseKindSchema,
  patterns: Schema.Array(Schema.String),
  targets: ExerciseTargetsSchema,
  region: RegionSchema,
  fits: Schema.Array(ExerciseFitSchema),
  position: BodyPositionSchema,
  endPosition: BodyPositionSchema,
  sideMode: SideModeSchema,
  doseModes: Schema.Array(DoseModeSchema),
  defaultMode: DoseModeSchema,
  typical: TypicalDoseSchema,
  repS: Schema.NullOr(Schema.Number),
  setupS: Schema.Number,
  loadable: Schema.Boolean,
  equipment: Schema.Array(Schema.Array(EquipmentRequirementSchema)),
  substitutes: Schema.Array(Schema.String),
  related: Schema.Array(Schema.String),
  intensity: IntensityLevelSchema,
  impact: ImpactLevelSchema,
  skill: SkillLevelSchema,
  description: Schema.String,
  cues: Schema.Array(Schema.String),
  animation: ExerciseAnimationSchema,
  confidence: ConfidenceLevelSchema,
  usageCount: Schema.Number,
});
export type SanitizedExercise = typeof SanitizedExerciseSchema.Type;

export const PlanItemSchema = Schema.Struct({
  exerciseId: Schema.String,
  mode: DoseModeSchema,
  reps: Schema.optional(Schema.Number),
  holdS: Schema.optional(Schema.Number),
  workS: Schema.optional(Schema.Number),
  distanceM: Schema.optional(Schema.Number),
  calories: Schema.optional(Schema.Number),
  sides: Schema.optional(PlanItemSidesSchema),
  equipmentOptionIndex: Schema.optional(Schema.NullOr(Schema.Int)),
  note: Schema.optional(Schema.String),
});
export type PlanItem = typeof PlanItemSchema.Type;

export const RideSegmentSchema = Schema.Struct({
  type: RideSegmentTypeSchema,
  position: RidePositionSchema,
  seconds: Schema.Number,
  cadenceRpm: RangeTupleSchema,
  resistance: RangeTupleSchema,
  effort: RideEffortSchema,
  targetHrZone: Schema.optional(HeartRateTypes.HeartRateZoneNumberSchema),
  targetHrBpm: Schema.optional(RangeTupleSchema),
  note: Schema.optional(Schema.String),
});
export type RideSegment = typeof RideSegmentSchema.Type;

export const WarmUpBlockSchema = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literal('warm_up'),
  title: Schema.String,
  rounds: Schema.optional(Schema.Int),
  items: Schema.Array(PlanItemSchema),
  restAfterS: Schema.optional(Schema.Number),
});
export type WarmUpBlock = typeof WarmUpBlockSchema.Type;

export const FlowBlockSchema = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literal('flow'),
  title: Schema.String,
  items: Schema.Array(PlanItemSchema),
  restAfterS: Schema.optional(Schema.Number),
});
export type FlowBlock = typeof FlowBlockSchema.Type;

export const CircuitBlockSchema = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literal('circuit'),
  title: Schema.String,
  rounds: Schema.Int,
  restBetweenItemsS: Schema.Number,
  restBetweenRoundsS: Schema.Number,
  items: Schema.Array(PlanItemSchema),
  restAfterS: Schema.optional(Schema.Number),
});
export type CircuitBlock = typeof CircuitBlockSchema.Type;

export const StrengthSetsBlockSchema = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literal('strength_sets'),
  title: Schema.String,
  sets: Schema.Int,
  restS: Schema.Number,
  items: Schema.Array(PlanItemSchema),
  restAfterS: Schema.optional(Schema.Number),
});
export type StrengthSetsBlock = typeof StrengthSetsBlockSchema.Type;

export const ConditioningBlockSchema = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literal('conditioning'),
  title: Schema.String,
  format: ConditioningFormatSchema,
  durationS: Schema.optional(Schema.Number),
  intervalS: Schema.optional(Schema.Number),
  alternate: Schema.optional(Schema.Boolean),
  workS: Schema.optional(Schema.Number),
  restS: Schema.optional(Schema.Number),
  rounds: Schema.optional(Schema.Int),
  repScheme: Schema.optional(Schema.Array(Schema.Int)),
  timeCapS: Schema.optional(Schema.Number),
  items: Schema.Array(PlanItemSchema),
  restAfterS: Schema.optional(Schema.Number),
});
export type ConditioningBlock = typeof ConditioningBlockSchema.Type;

export const HoldSequenceBlockSchema = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literal('hold_sequence'),
  title: Schema.String,
  items: Schema.Array(PlanItemSchema),
  restAfterS: Schema.optional(Schema.Number),
});
export type HoldSequenceBlock = typeof HoldSequenceBlockSchema.Type;

export const CoolDownBlockSchema = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literal('cool_down'),
  title: Schema.String,
  items: Schema.Array(PlanItemSchema),
  restAfterS: Schema.optional(Schema.Number),
});
export type CoolDownBlock = typeof CoolDownBlockSchema.Type;

export const RideBlockSchema = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literal('ride'),
  title: Schema.String,
  exerciseId: Schema.String,
  rideStyle: RideClassStyleSchema,
  segments: Schema.Array(RideSegmentSchema),
  restAfterS: Schema.optional(Schema.Number),
});
export type RideBlock = typeof RideBlockSchema.Type;

export const PlanBlockSchema = Schema.Union([
  WarmUpBlockSchema,
  FlowBlockSchema,
  CircuitBlockSchema,
  StrengthSetsBlockSchema,
  ConditioningBlockSchema,
  HoldSequenceBlockSchema,
  CoolDownBlockSchema,
  RideBlockSchema,
]);
export type PlanBlock = typeof PlanBlockSchema.Type;

export const SessionPlanSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  archetype: WorkoutArchetypeSchema,
  targetMinutes: Schema.Number,
  estimatedSeconds: Schema.Number,
  focusAreas: Schema.Array(Schema.String),
  blocks: Schema.Array(PlanBlockSchema),
  hrPrescription: Schema.optional(HeartRateTypes.SessionHeartRatePrescriptionSchema),
  notes: Schema.optional(Schema.Array(Schema.String)),
});
export type SessionPlan = typeof SessionPlanSchema.Type;

export const ConstraintAdjustmentSchema = Schema.Struct({
  avoidAreas: Schema.optional(Schema.Array(Schema.String)),
  maxImpact: Schema.optional(ImpactLevelSchema),
  maxIntensity: Schema.optional(IntensityLevelSchema),
  maxMinutes: Schema.optional(Schema.Number),
  onlyEquipment: Schema.optional(Schema.Array(Schema.String)),
  withoutEquipment: Schema.optional(Schema.Array(Schema.String)),
  lowEnergyShorten: Schema.optional(Schema.Boolean),
  reason: Schema.optional(Schema.String),
});
export type ConstraintAdjustment = typeof ConstraintAdjustmentSchema.Type;

export const WeekdaySchema = Schema.Literals([0, 1, 2, 3, 4, 5, 6]);
export type Weekday = typeof WeekdaySchema.Type;

export const TrainingScheduleSchema = Schema.Struct({
  memberId: Schema.String,
  scheduledWeekdays: Schema.Array(WeekdaySchema),
  targetMinutes: Schema.Number,
  preferredArchetypes: Schema.optional(Schema.Array(WorkoutArchetypeSchema)),
});
export type TrainingSchedule = typeof TrainingScheduleSchema.Type;

export const StreakLedgerSchema = Schema.Struct({
  memberId: Schema.String,
  consecutiveScheduledCount: Schema.Int,
  earnedShortenTokens: Schema.Int,
  totalCompleted: Schema.Int,
  lastEvaluatedDate: Schema.NullOr(Schema.String),
  completedDates: Schema.Array(Schema.String),
});
export type StreakLedger = typeof StreakLedgerSchema.Type;

export const AudioCueKindSchema = Schema.Literals([
  'intro',
  'midpoint',
  'side_switch',
  'pre_transition',
  'countdown',
  'rest',
  'transition',
  'complete',
]);
export type AudioCueKind = typeof AudioCueKindSchema.Type;

export const AudioCueSchema = Schema.Struct({
  kind: AudioCueKindSchema,
  stepId: Schema.String,
  text: Schema.String,
  atSecond: Schema.optional(Schema.Number),
});
export type AudioCue = typeof AudioCueSchema.Type;

export const PlaybackStepKindSchema = Schema.Literals([
  'exercise',
  'rest',
  'ride_segment',
  'transition',
]);
export type PlaybackStepKind = typeof PlaybackStepKindSchema.Type;

export const PlaybackPacingSchema = Schema.Literals(['timed', 'self_paced']);
export type PlaybackPacing = typeof PlaybackPacingSchema.Type;

export const PlaybackSideSchema = Schema.Literals(['both', 'left', 'right', 'alternating']);
export type PlaybackSide = typeof PlaybackSideSchema.Type;

export const PlaybackStepAudioSchema = Schema.Struct({
  introCue: Schema.String,
  midpointCue: Schema.optional(Schema.String),
  sideSwitchCue: Schema.optional(Schema.String),
  preTransitionCue: Schema.optional(Schema.String),
  countdownCue: Schema.optional(Schema.String),
  restCue: Schema.optional(Schema.String),
});
export type PlaybackStepAudio = typeof PlaybackStepAudioSchema.Type;

export const PlaybackStepSchema = Schema.Struct({
  index: Schema.Int,
  id: Schema.String,
  blockId: Schema.String,
  blockKind: BlockKindSchema,
  blockTitle: Schema.String,
  stepKind: PlaybackStepKindSchema,
  pacing: PlaybackPacingSchema,
  title: Schema.String,
  exerciseId: Schema.NullOr(Schema.String),
  motionId: Schema.NullOr(Schema.String),
  animationStatus: Schema.NullOr(AnimationStatusSchema),
  side: Schema.NullOr(PlaybackSideSchema),
  round: Schema.optional(Schema.Int),
  totalRounds: Schema.optional(Schema.Int),
  set: Schema.optional(Schema.Int),
  totalSets: Schema.optional(Schema.Int),
  targetReps: Schema.optional(Schema.Int),
  plannedSeconds: Schema.Number,
  prepSeconds: Schema.optional(Schema.Int),
  workSeconds: Schema.optional(Schema.Int),
  cues: Schema.Array(Schema.String),
  targetHrZone: Schema.optional(HeartRateTypes.HeartRateZoneNumberSchema),
  targetHrBpm: Schema.optional(RangeTupleSchema),
  rideTarget: Schema.optional(RideSegmentSchema),
  audio: PlaybackStepAudioSchema,
});
export type PlaybackStep = typeof PlaybackStepSchema.Type;

export const LiveWorkoutStatusSchema = Schema.Literals([
  'idle',
  'running',
  'paused',
  'waiting_for_rep',
  'completed',
]);
export type LiveWorkoutStatus = typeof LiveWorkoutStatusSchema.Type;

export const LiveWorkoutStateSchema = Schema.Struct({
  sessionId: Schema.String,
  status: LiveWorkoutStatusSchema,
  currentStepIndex: Schema.Int,
  stepElapsedMs: Schema.Number,
  totalElapsedMs: Schema.Number,
  steps: Schema.Array(PlaybackStepSchema),
  emittedAudioCues: Schema.Array(AudioCueSchema),
  pendingAudioQueue: Schema.Array(AudioCueSchema),
  lastCountdownFired: Schema.NullOr(Schema.Int),
  midpointFired: Schema.Boolean,
  bikeStats: Schema.optional(BikeTelemetry.BikeRideStatsSchema),
  syncedAtMs: Schema.optional(Schema.Number),
  originClientId: Schema.optional(Schema.String),
  version: Schema.Int,
});
export type LiveWorkoutState = typeof LiveWorkoutStateSchema.Type;
