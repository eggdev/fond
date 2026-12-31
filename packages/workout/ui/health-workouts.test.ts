import { expect, test } from 'bun:test';

import * as HeartRate from '@repo/workout/types/heart-rate-math';
import * as HeartRateScheduler from '@repo/workout/types/heart-rate-scheduler';
import * as HealthBridge from '@repo/workout/ui/health-bridge';
import * as HealthWorkouts from '@repo/workout/ui/health-workouts';

test('normalizeHealthDaySummary retains typed Apple Health workouts and toRecentVitalDays keeps source isolation tags', () => {
  const day = HealthBridge.normalizeHealthDaySummary({
    date: '2026-12-29',
    restingHrBpm: 54,
    rhrSourceId: 'apple-healthkit',
    hrvMs: 66,
    hrvStatistic: 'sdnn',
    hrvSourceId: 'apple-healthkit',
    sleepHours: 7.4,
    workouts: [
      {
        activityType: 'cycling',
        durationMinutes: 30,
        activeKcal: 260,
        completedAt: '2026-12-29T13:00:00.000Z',
        isFondExport: false,
      },
      {
        activityType: 'strength',
        durationMinutes: 30,
        isFondExport: true,
      },
    ],
  });

  expect(day).toBeDefined();
  expect(day?.workouts?.length).toBe(2);

  const vitals = HealthWorkouts.toRecentVitalDays(day ? [day] : []);
  expect(vitals).toEqual([
    {
      date: '2026-12-29',
      restingHrBpm: 54,
      rhrSourceId: 'apple-healthkit',
      hrvMs: 66,
      hrvStatistic: 'sdnn',
      hrvSourceId: 'apple-healthkit',
      sleepHours: 7.4,
    },
  ]);
});

test('external Apple Health workouts deduplicate Fond exports and feed 80/20 + leg recovery rules', () => {
  const healthDays: HealthBridge.HealthDaySummary[] = [
    {
      date: '2026-12-28',
      workouts: [
        // Hard Peloton app interval ride (~12 kcal/min -> Z4 intervals).
        {
          activityType: 'cycling',
          durationMinutes: 30,
          activeKcal: 360,
          completedAt: '2026-12-28T12:00:00.000Z',
        },
        // Short 6-minute walk should be ignored.
        { activityType: 'other', durationMinutes: 6 },
      ],
    },
    {
      date: '2026-12-29',
      workouts: [
        // Easy Zone 2 Peloton app ride (~7 kcal/min -> Z2 base).
        {
          activityType: 'cycling',
          durationMinutes: 30,
          activeKcal: 210,
          completedAt: '2026-12-29T13:00:00.000Z',
        },
      ],
    },
    {
      date: '2026-12-30',
      workouts: [
        // Already exported by Fond: must not be double-counted.
        {
          activityType: 'strength',
          durationMinutes: 30,
          isFondExport: true,
        },
        // Duplicate strength on same date as existing Fond lower_strength: must deduplicate.
        {
          activityType: 'strength',
          durationMinutes: 30,
          completedAt: '2026-12-30T14:00:00.000Z',
        },
      ],
    },
  ];

  const fondSessions = [
    {
      date: '2026-12-30',
      completedAt: '2026-12-30T14:00:00.000Z',
      archetype: 'lower_strength' as const,
      durationMinutes: 30,
      targetZone: 2 as const,
    },
  ];

  const merged = HealthWorkouts.mergeFondAndHealthSessions(fondSessions, healthDays);
  expect(merged.length).toBe(3);
  expect(merged[0]?.archetype).toBe('peloton_ride');
  expect(merged[0]?.targetZone).toBe(4);
  expect(merged[1]?.archetype).toBe('peloton_ride');
  expect(merged[1]?.targetZone).toBe(2);
  expect(merged[2]?.archetype).toBe('lower_strength');

  const profile = HeartRate.resolveHeartRateProfile({
    ageYears: 34,
    restingHrBpm: 54,
    splitModel: 'hybrid',
    autoAdapt: true,
  });
  const rec = HeartRateScheduler.recommendHeartRateSession({
    profile,
    targetDate: '2026-12-31',
    hasBike: true,
    hasPilatesBoard: true,
    recentSessions: merged,
  });
  expect(rec.weeklyBudget.hardCardioSessions).toBe(1);
  expect(rec.weeklyBudget.zone2Sessions).toBe(1);
  expect(rec.weeklyBudget.strengthSessions).toBe(1);
  expect(rec.archetype).toBe('upper_push_pull');
});
