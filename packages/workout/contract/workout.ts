import * as Access from '@repo/access/contract/access';
import * as ContractCommand from '@repo/sync/contract/command';
import * as Define from '@repo/sync/contract/define';
import * as EngineGroups from '@repo/sync/contract/engine-groups';
import * as Fields from '@repo/sync/contract/fields';
import * as SyncRecord from '@repo/sync/contract/record';
import type { RowOf } from '@repo/sync/contract/record';
import * as ContractRoute from '@repo/sync/contract/route';

const workoutArchetypeField = Fields.oneOf(
  'lower_strength',
  'upper_push_pull',
  'flow_mobility',
  'posterior_conditioning',
  'peloton_ride',
  'pilates_core',
);

const queuedWorkoutStatusField = Fields.oneOf('queued', 'active', 'completed', 'skipped');
const livePlaybackStatusField = Fields.oneOf('ready', 'playing', 'paused', 'finished');
const controllerDeviceField = Fields.oneOf('phone', 'peloton', 'tablet', 'web');
const streakActionField = Fields.oneOf('sync', 'redeem-shorten', 'health-active-day');

export const householdEquipmentRecord = SyncRecord.record('HouseholdEquipment', {
  fields: {
    id: 'string',
    spaceId: 'string',
    item: Fields.text({ min: 1, max: 64 }),
    count: 'integer',
    weightsJson: 'string',
    note: 'string',
    updatedAt: 'string',
  },
  groups: [Access.spaceGroup.by('spaceId')],
});
export type HouseholdEquipmentRecord = RowOf<typeof householdEquipmentRecord>;

export const queuedWorkoutRecord = SyncRecord.record('QueuedWorkout', {
  fields: {
    id: 'string',
    userId: 'string',
    date: 'string',
    archetype: workoutArchetypeField,
    title: Fields.text({ min: 1, max: 140 }),
    durationMinutes: 'integer',
    status: queuedWorkoutStatusField,
    shortened: 'boolean',
    planJson: 'string',
    constraintsJson: 'string',
    updatedAt: 'string',
  },
  groups: [EngineGroups.userGroup.by('userId')],
});
export type QueuedWorkout = RowOf<typeof queuedWorkoutRecord>;

export const workoutSessionRecord = SyncRecord.record('WorkoutSession', {
  fields: {
    id: 'string',
    userId: 'string',
    date: 'string',
    archetype: workoutArchetypeField,
    title: Fields.text({ min: 1, max: 140 }),
    durationMinutes: 'integer',
    shortened: 'boolean',
    planJson: 'string',
    completedAt: 'string',
    exportedToHealth: 'boolean',
    updatedAt: 'string',
  },
  groups: [EngineGroups.userGroup.by('userId')],
});
export type WorkoutSession = RowOf<typeof workoutSessionRecord>;

export const streakLedgerRecord = SyncRecord.record('StreakLedger', {
  fields: {
    id: 'string',
    userId: 'string',
    consecutiveScheduledCount: 'integer',
    earnedShortenTokens: 'integer',
    totalCompleted: 'integer',
    scheduledWeekdaysJson: 'string',
    lastEvaluatedDate: 'string?',
    completedDatesJson: 'string',
    updatedAt: 'string',
  },
  groups: [EngineGroups.userGroup.by('userId')],
});
export type StreakLedgerRecord = RowOf<typeof streakLedgerRecord>;

export const livePlaybackRecord = SyncRecord.record('LivePlayback', {
  fields: {
    id: 'string',
    spaceId: 'string',
    activeUserId: 'string',
    queuedWorkoutId: 'string',
    status: livePlaybackStatusField,
    stepIndex: 'integer',
    stateJson: 'string',
    controllerDevice: controllerDeviceField,
    updatedAt: 'string',
  },
  groups: [Access.spaceGroup.by('spaceId')],
});
export type LivePlayback = RowOf<typeof livePlaybackRecord>;

export const householdEquipmentOf = SyncRecord.load(
  'workout/household-equipment-of',
  householdEquipmentRecord,
  Access.spaceGroup,
  {
    tool: {
      says: 'List shared household gym equipment configured for a space.',
      fields: ['id', 'spaceId', 'item', 'count', 'weightsJson', 'note', 'updatedAt'],
    },
  },
);

export const queuedWorkoutsOf = SyncRecord.load(
  'workout/queued-workouts-of',
  queuedWorkoutRecord,
  EngineGroups.userGroup,
  {
    tool: {
      says: 'List queued and active daily workouts for the signed-in user.',
      fields: [
        'id',
        'userId',
        'date',
        'archetype',
        'title',
        'durationMinutes',
        'status',
        'shortened',
        'updatedAt',
      ],
    },
  },
);

export const workoutSessionsOf = SyncRecord.load(
  'workout/workout-sessions-of',
  workoutSessionRecord,
  EngineGroups.userGroup,
  {
    tool: {
      says: 'List completed workout sessions for the signed-in user.',
      fields: [
        'id',
        'userId',
        'date',
        'archetype',
        'title',
        'durationMinutes',
        'shortened',
        'completedAt',
        'exportedToHealth',
      ],
    },
  },
);

export const streakLedgerOf = SyncRecord.load(
  'workout/streak-ledger-of',
  streakLedgerRecord,
  EngineGroups.userGroup,
  {
    tool: {
      says: 'Read the streak count, scheduled days, and earned shorten tokens for the signed-in user.',
      fields: [
        'id',
        'userId',
        'consecutiveScheduledCount',
        'earnedShortenTokens',
        'totalCompleted',
        'scheduledWeekdaysJson',
        'lastEvaluatedDate',
        'completedDatesJson',
      ],
    },
  },
);

export const livePlaybackOf = SyncRecord.load(
  'workout/live-playback-of',
  livePlaybackRecord,
  Access.spaceGroup,
  {
    tool: {
      says: 'Read the active Phone and Peloton live playback session for a household space.',
      fields: [
        'id',
        'spaceId',
        'activeUserId',
        'queuedWorkoutId',
        'status',
        'stepIndex',
        'controllerDevice',
        'updatedAt',
      ],
    },
  },
);

export const saveEquipment = ContractCommand.command('workout/save-equipment', {
  input: {
    id: 'string',
    spaceId: 'string',
    item: Fields.text({ min: 1, max: 64 }),
    count: 'integer',
    weightsJson: 'string',
    note: 'string',
    at: 'now',
  },
  waits: 'local',
  access: 'group',
  refuses: ['invalid-count'],
  tool: {
    does: 'changes',
    idempotent: true,
    closed: true,
    says: 'Save or update a shared household equipment item for a space.',
  },
});

export const saveQueuedWorkout = ContractCommand.command('workout/save-queued-workout', {
  input: {
    id: 'string',
    userId: 'string',
    date: 'string',
    archetype: workoutArchetypeField,
    title: Fields.text({ min: 1, max: 140 }),
    durationMinutes: 'integer',
    status: queuedWorkoutStatusField,
    shortened: 'boolean',
    planJson: 'string',
    constraintsJson: 'string',
    at: 'now',
  },
  waits: 'local',
  access: 'group',
  refuses: ['invalid-plan'],
  tool: {
    does: 'changes',
    idempotent: true,
    closed: true,
    says: 'Save or update a queued daily workout plan for the signed-in user.',
  },
});

export const completeWorkout = ContractCommand.command('workout/complete-workout', {
  input: {
    queuedWorkoutId: 'string',
    sessionId: 'string',
    streakId: 'string',
    userId: 'string',
    date: 'string',
    archetype: workoutArchetypeField,
    title: Fields.text({ min: 1, max: 140 }),
    durationMinutes: 'integer',
    shortened: 'boolean',
    planJson: 'string',
    exportedToHealth: 'boolean',
    isScheduledDay: 'boolean',
    at: 'now',
  },
  waits: 'local',
  access: 'group',
  refuses: ['already-completed'],
  tool: {
    does: 'changes',
    idempotent: true,
    closed: true,
    says: 'Complete a queued workout, log the workout session, and advance the earned-shorten streak ledger.',
  },
});

export const saveStreak = ContractCommand.command('workout/save-streak', {
  input: {
    id: 'string',
    userId: 'string',
    consecutiveScheduledCount: 'integer',
    earnedShortenTokens: 'integer',
    totalCompleted: 'integer',
    scheduledWeekdaysJson: 'string',
    lastEvaluatedDate: 'string?',
    completedDatesJson: 'string',
    action: streakActionField,
    actionDate: 'string?',
    at: 'now',
  },
  waits: 'local',
  access: 'group',
  refuses: ['no-shorten-tokens'],
  tool: {
    does: 'changes',
    idempotent: true,
    closed: true,
    says: 'Save training schedule and streak ledger, redeem an earned shorten token, or record an Apple Health active day.',
  },
});

export const syncLivePlayback = ContractCommand.command('workout/sync-live-playback', {
  input: {
    id: 'string',
    spaceId: 'string',
    activeUserId: 'string',
    queuedWorkoutId: 'string',
    status: livePlaybackStatusField,
    stepIndex: 'integer',
    stateJson: 'string',
    controllerDevice: controllerDeviceField,
    at: 'now',
  },
  waits: 'local',
  access: 'group',
  refuses: [],
  tool: {
    does: 'changes',
    idempotent: true,
    closed: true,
    says: 'Sync real-time workout playback state between Phone and Peloton devices in a household space.',
  },
});

export const catalogRoute = ContractRoute.route('workout/catalog', {
  method: 'GET',
  path: '/api/workout/catalog',
  body: 'none',
  says: 'The web and native apps load the sanitized exercise catalog, block rules, and position transitions.',
});

export const basePosesRoute = ContractRoute.route('workout/base-poses', {
  method: 'GET',
  path: '/api/workout/base-poses',
  body: 'none',
  says: 'The web and native mannequin renderers load the shared skeleton base poses.',
});

export const motionRoute = ContractRoute.route('workout/motion', {
  method: 'GET',
  path: '/api/workout/motion/:id',
  body: 'none',
  says: 'The web and native mannequin renderers load one exercise motion clip by slug.',
});

export const generateRoute = ContractRoute.route('workout/generate', {
  method: 'POST',
  path: '/api/workout/generate',
  body: {
    date: 'string?',
    householdEquipment: 'object?',
    recentSessions: 'array?',
    archetype: 'string?',
    rideStyle: 'string?',
    minutes: 'number?',
    constraintText: 'string?',
    heartRateProfile: 'object?',
    recentVitals: 'array?',
    seed: 'number?',
  },
  says: 'The workout planner generates a cohesive HR-guided session plan and compiled playback steps.',
});

export const adjustRoute = ContractRoute.route('workout/adjust', {
  method: 'POST',
  path: '/api/workout/adjust',
  body: {
    plan: 'object',
    householdEquipment: 'object?',
    constraintText: 'string',
  },
  says: 'The workout player adjusts an active or queued plan for soreness, energy, or equipment constraints.',
});

export const workoutContract = Define.defineContract('workout', {
  records: [
    householdEquipmentRecord,
    queuedWorkoutRecord,
    workoutSessionRecord,
    streakLedgerRecord,
    livePlaybackRecord,
  ],
  commands: [saveEquipment, saveQueuedWorkout, completeWorkout, saveStreak, syncLivePlayback],
  loads: [
    householdEquipmentOf,
    queuedWorkoutsOf,
    workoutSessionsOf,
    streakLedgerOf,
    livePlaybackOf,
  ],
  jobs: [],
  routes: [catalogRoute, basePosesRoute, motionRoute, generateRoute, adjustRoute],
  workflows: [],
});
