import { expect, test } from 'bun:test';

import * as CmdGenerate from '@features/workout/model/cmd-generate';
import * as WorkoutDerive from '@features/workout/model/workout-derive';
import * as Helpers from '@features/workout/model/workout-helpers';
import * as Queries from '@features/workout/model/workout-queries';
import { accessClient } from '@repo/access/runtime/client';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as Contract from '@repo/workout/contract/workout';
import { workoutClient } from '@repo/workout/runtime/client';
import * as HeartRate from '@repo/workout/types/heart-rate-math';
import * as HeartRateScheduler from '@repo/workout/types/heart-rate-scheduler';
import type { SessionPlan } from '@repo/workout/types/workout';
import * as AthVitalsStorage from '@repo/workout/ui/ath-vitals-storage';
import * as HealthBridge from '@repo/workout/ui/health-bridge';
import { AsyncResult } from 'effect/reactivity';

const bikePlan: SessionPlan = {
  id: 'bike-plan',
  title: 'Zone 2 Base Ride',
  archetype: 'peloton_ride',
  targetMinutes: 25,
  estimatedSeconds: 1500,
  focusAreas: ['quads', 'glutes'],
  blocks: [
    {
      id: 'ride-1',
      kind: 'ride',
      title: 'Zone 2 Base Ride',
      exerciseId: 'bike',
      rideStyle: 'zone2_base',
      segments: [
        {
          type: 'warm_up',
          seconds: 300,
          cadenceRpm: [80, 90],
          resistance: [25, 32],
          position: 'seated',
          effort: 'easy',
        },
      ],
    },
  ],
};

const legsPlan: SessionPlan = {
  id: 'legs-plan',
  title: 'Lower Body Strength',
  archetype: 'lower_strength',
  targetMinutes: 30,
  estimatedSeconds: 1800,
  focusAreas: ['quads', 'glutes'],
  blocks: [
    {
      id: 'str-1',
      kind: 'strength_sets',
      title: 'Goblet Squats',
      sets: 3,
      restS: 60,
      items: [{ exerciseId: 'goblet-squat', mode: 'reps', reps: 10, sides: 'both' }],
    },
  ],
};

test('buildRecentSessionHistory reverses descending pool history into chronological order and routes legs-after-bike to upper body', () => {
  const { contracts, commands } = Define.clientOf([accessClient, workoutClient]);
  const pool = Pool.createPool(commands, contracts);

  // Save earlier bike rides (Dec 29) and yesterday's leg workout (Dec 30).
  pool.run(Contract.saveQueuedWorkout, {
    id: 'q-bike-1',
    userId: 'local-athlete',
    date: '2026-12-29',
    archetype: 'peloton_ride',
    title: bikePlan.title,
    durationMinutes: 25,
    status: 'completed',
    shortened: false,
    planJson: Helpers.encodePlanEnvelope(bikePlan, []),
    constraintsJson: '[]',
  });
  pool.run(Contract.completeWorkout, {
    queuedWorkoutId: 'q-bike-1',
    sessionId: 'sess-bike-1',
    streakId: 'streak-local-athlete',
    userId: 'local-athlete',
    date: '2026-12-29',
    archetype: 'peloton_ride',
    title: bikePlan.title,
    durationMinutes: 25,
    shortened: false,
    planJson: Helpers.encodePlanEnvelope(bikePlan, []),
    exportedToHealth: false,
    isScheduledDay: true,
  });

  pool.run(Contract.saveQueuedWorkout, {
    id: 'q-legs-1',
    userId: 'local-athlete',
    date: '2026-12-30',
    archetype: 'lower_strength',
    title: legsPlan.title,
    durationMinutes: 30,
    status: 'completed',
    shortened: false,
    planJson: Helpers.encodePlanEnvelope(legsPlan, []),
    constraintsJson: '[]',
  });
  pool.run(Contract.completeWorkout, {
    queuedWorkoutId: 'q-legs-1',
    sessionId: 'sess-legs-1',
    streakId: 'streak-local-athlete',
    userId: 'local-athlete',
    date: '2026-12-30',
    archetype: 'lower_strength',
    title: legsPlan.title,
    durationMinutes: 30,
    shortened: false,
    planJson: Helpers.encodePlanEnvelope(legsPlan, []),
    exportedToHealth: false,
    isScheduledDay: true,
  });

  const snapshot = Queries.readPoolSnapshot(pool);
  const { recentSessions, recentArchetypes, recentExerciseIds } =
    CmdGenerate.buildRecentSessionHistory(snapshot);

  expect(recentArchetypes).toEqual(['peloton_ride', 'lower_strength']);
  expect(recentSessions.at(-1)?.archetype).toBe('lower_strength');
  expect(recentSessions[0]?.rideStyle).toBe('zone2_base');
  expect(recentExerciseIds).toContain('goblet-squat');

  const profile = HeartRate.resolveHeartRateProfile({
    ageYears: 34,
    restingHrBpm: 54,
    splitModel: 'hybrid',
    autoAdapt: true,
  });
  const rec = HeartRateScheduler.recommendHeartRateSession({
    profile,
    hasBike: true,
    hasPilatesBoard: true,
    recentSessions,
  });
  expect(rec.archetype).toBe('upper_push_pull');
});

test('buildGenerateRequest and deriveWorkoutView forward Apple Health vitals, external workouts, and scheduledWeekdays', () => {
  const { contracts, commands } = Define.clientOf([accessClient, workoutClient]);
  const pool = Pool.createPool(commands, contracts);
  pool.confirmActor({ organizationId: 'studio', userId: 'local-athlete' });
  pool.run(Contract.saveStreak, {
    id: 'streak-local-athlete',
    userId: 'local-athlete',
    consecutiveScheduledCount: 2,
    earnedShortenTokens: 0,
    totalCompleted: 2,
    scheduledWeekdaysJson: '[1,2,4,5]',
    lastEvaluatedDate: '2026-12-30',
    completedDatesJson: '["2026-12-29","2026-12-30"]',
    action: 'sync',
  });

  const mergedHealthDays = AthVitalsStorage.mergeHealthAndAthDays(
    [
      {
        date: '2026-12-29',
        restingHrBpm: 54,
        rhrSourceId: 'apple-healthkit',
        hrvMs: 65,
        hrvStatistic: 'sdnn',
        hrvSourceId: 'apple-healthkit',
        workouts: [
          {
            activityType: 'cycling',
            durationMinutes: 30,
            activeKcal: 240,
            completedAt: '2026-12-29T13:00:00.000Z',
          },
        ],
      },
    ],
    [],
  );

  const snapshot = Queries.readPoolSnapshot(pool);
  const request = CmdGenerate.buildGenerateRequest(snapshot, mergedHealthDays, {
    date: '2026-12-31',
  });
  expect(request.heartRateProfile?.scheduledWeekdays).toEqual([1, 2, 4, 5]);
  expect(request.recentVitals?.[0]?.hrvStatistic).toBe('sdnn');
  expect(request.recentVitals?.[0]?.hrvSourceId).toBe('apple-healthkit');
  expect(request.recentArchetypes).toEqual(['peloton_ride']);

  const derived = WorkoutDerive.deriveWorkoutView(AsyncResult.success(snapshot), {
    todayDate: '2026-12-31',
    awaitingPlan: false,
    query: '',
    selectedStepId: null,
    voiceEnabled: false,
    liveState: null,
    appliedRemoteUpdatedAt: null,
    goals: HealthBridge.DEFAULT_PERSONAL_GOALS,
    healthDays: mergedHealthDays,
  });
  expect(derived.hrProfile.restingHrBpm).toBe(54);
  expect(derived.hrWeeklyBudget.zone2Sessions).toBe(1);
});
