import { expect, test } from 'bun:test';

import * as CmdGenerate from '@features/workout/model/cmd-generate';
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
