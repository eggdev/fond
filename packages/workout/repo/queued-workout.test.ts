import { expect, test } from 'bun:test';

import * as HouseholdEquipmentRepo from '@repo/workout/repo/household-equipment';
import * as LivePlaybackRepo from '@repo/workout/repo/live-playback';
import * as QueuedWorkoutRepo from '@repo/workout/repo/queued-workout';
import * as StreakLedgerRepo from '@repo/workout/repo/streak-ledger';
import * as WorkoutSessionRepo from '@repo/workout/repo/workout-session';

test('all five workout repo mappers round-trip records through rows identically', () => {
  const equipmentRecord = {
    id: 'eq-1',
    spaceId: 'general',
    item: 'dumbbell',
    count: 2,
    weightsJson: '[15,25]',
    note: 'Pair of adjustable dumbbells',
    updatedAt: '2026-10-28T12:00:00.000Z',
  };
  expect(
    HouseholdEquipmentRepo.toRecord(HouseholdEquipmentRepo.toRow(equipmentRecord, 'org-a')),
  ).toEqual(equipmentRecord);

  const queuedRecord = {
    id: 'queued-workout-1',
    userId: 'user-1',
    date: '2026-10-28',
    archetype: 'lower_strength' as const,
    title: 'Lower Body Strength & Accessory Circuit',
    durationMinutes: 30,
    status: 'queued' as const,
    shortened: false,
    planJson: '{"id":"plan-1","blocks":[]}',
    constraintsJson: '[]',
    updatedAt: '2026-10-28T12:30:00.000Z',
  };
  expect(QueuedWorkoutRepo.toRecord(QueuedWorkoutRepo.toRow(queuedRecord, 'org-a'))).toEqual(
    queuedRecord,
  );

  const sessionRecord = {
    id: 'session-1',
    userId: 'user-1',
    date: '2026-10-28',
    archetype: 'flow_mobility' as const,
    title: 'Cohesive Mat Flow & Mobility',
    durationMinutes: 25,
    shortened: false,
    planJson: '{"id":"plan-2","blocks":[]}',
    completedAt: '2026-10-28T13:00:00.000Z',
    exportedToHealth: true,
    updatedAt: '2026-10-28T13:00:00.000Z',
  };
  expect(WorkoutSessionRepo.toRecord(WorkoutSessionRepo.toRow(sessionRecord, 'org-a'))).toEqual(
    sessionRecord,
  );

  const streakRecord = {
    id: 'streak-1',
    userId: 'user-1',
    consecutiveScheduledCount: 3,
    earnedShortenTokens: 1,
    totalCompleted: 9,
    scheduledWeekdaysJson: '[1,3,5]',
    lastEvaluatedDate: '2026-10-28',
    completedDatesJson: '["2026-10-24","2026-10-26","2026-10-28"]',
    updatedAt: '2026-10-28T13:05:00.000Z',
  };
  expect(StreakLedgerRepo.toRecord(StreakLedgerRepo.toRow(streakRecord, 'org-a'))).toEqual(
    streakRecord,
  );

  const playbackRecord = {
    id: 'playback-1',
    spaceId: 'general',
    activeUserId: 'user-1',
    queuedWorkoutId: 'queued-workout-1',
    status: 'playing' as const,
    stepIndex: 2,
    stateJson: '{"status":"running","currentStepIndex":2}',
    controllerDevice: 'phone' as const,
    updatedAt: '2026-10-28T13:10:00.000Z',
  };
  expect(LivePlaybackRepo.toRecord(LivePlaybackRepo.toRow(playbackRecord, 'org-a'))).toEqual(
    playbackRecord,
  );
});
