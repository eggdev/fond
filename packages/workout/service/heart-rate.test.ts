import { expect, test } from 'bun:test';

import * as PlannerTiming from '@repo/workout/service/planner-timing';
import * as PlaybackAudio from '@repo/workout/service/playback-audio';
import * as HeartRate from '@repo/workout/types/heart-rate-math';
import * as HeartRateScheduler from '@repo/workout/types/heart-rate-scheduler';

test('Tanaka max HR and Karvonen HRR zones personalize accurately by resting HR', () => {
  expect(HeartRate.estimateMaxHrTanaka(35)).toBe(184);

  const trained = HeartRate.resolveHeartRateProfile({
    ageYears: 35,
    restingHrBpm: 45,
    maxHrBpm: 185,
  });
  const sedentary = HeartRate.resolveHeartRateProfile({
    ageYears: 35,
    restingHrBpm: 75,
    maxHrBpm: 185,
  });

  const trainedZ2 = HeartRate.getZoneBand(HeartRate.computeKarvonenZones(trained), 2);
  const sedentaryZ2 = HeartRate.getZoneBand(HeartRate.computeKarvonenZones(sedentary), 2);

  expect(trainedZ2.minBpm).toBe(129);
  expect(trainedZ2.maxBpm).toBe(143);
  expect(sedentaryZ2.minBpm).toBe(141);
  expect(sedentaryZ2.maxBpm).toBe(152);
});

test('daily readiness distinguishes green, amber, and red autonomic states from 7-day baseline', () => {
  const baseline = [
    { date: '2026-12-14', hrvMs: 65, restingHrBpm: 54, sleepHours: 7.5 },
    { date: '2026-12-15', hrvMs: 68, restingHrBpm: 53, sleepHours: 7.4 },
    { date: '2026-12-16', hrvMs: 62, restingHrBpm: 55, sleepHours: 7.6 },
    { date: '2026-12-17', hrvMs: 66, restingHrBpm: 54, sleepHours: 7.2 },
    { date: '2026-12-18', hrvMs: 64, restingHrBpm: 54, sleepHours: 7.5 },
  ];

  const green = HeartRate.assessDailyReadiness([
    ...baseline,
    { date: '2026-12-19', hrvMs: 67, restingHrBpm: 54, sleepHours: 7.5 },
  ]);
  expect(green.level).toBe('green');

  const amber = HeartRate.assessDailyReadiness([
    ...baseline,
    { date: '2026-12-19', hrvMs: 56, restingHrBpm: 58, sleepHours: 5.7 },
  ]);
  expect(amber.level).toBe('amber');

  const red = HeartRate.assessDailyReadiness([
    ...baseline,
    { date: '2026-12-19', hrvMs: 42, restingHrBpm: 62, sleepHours: 4.8 },
  ]);
  expect(red.level).toBe('red');
});

test('hybrid HR recommender avoids lower-body + VO2max interference and auto-adapts on red readiness', () => {
  const profile = HeartRate.resolveHeartRateProfile({
    ageYears: 34,
    restingHrBpm: 54,
    splitModel: 'hybrid',
    autoAdapt: true,
  });

  const afterLegs = HeartRateScheduler.recommendHeartRateSession({
    profile,
    hasBike: true,
    recentSessions: [{ archetype: 'lower_strength', durationMinutes: 30, targetZone: 2 }],
  });
  expect(afterLegs.archetype).toBe('peloton_ride');
  expect(afterLegs.rideStyle).toBe('zone2_base');
  expect(afterLegs.targetZone).toBe(2);

  const readyForHard = HeartRateScheduler.recommendHeartRateSession({
    profile,
    hasBike: true,
    recentSessions: [
      { archetype: 'peloton_ride', rideStyle: 'zone2_base', durationMinutes: 35, targetZone: 2 },
      { archetype: 'lower_strength', durationMinutes: 30, targetZone: 2 },
      { archetype: 'peloton_ride', rideStyle: 'zone2_base', durationMinutes: 35, targetZone: 2 },
      { archetype: 'upper_push_pull', durationMinutes: 30, targetZone: 2 },
    ],
  });
  expect(readyForHard.archetype).toBe('peloton_ride');
  expect(readyForHard.rideStyle).toBe('vo2_4x4');
  expect(readyForHard.targetZone).toBe(4);

  const redDay = HeartRateScheduler.recommendHeartRateSession({
    profile,
    hasBike: true,
    vitals: [
      { date: '2026-12-15', hrvMs: 66, restingHrBpm: 54 },
      { date: '2026-12-16', hrvMs: 64, restingHrBpm: 54 },
      { date: '2026-12-17', hrvMs: 65, restingHrBpm: 55 },
      { date: '2026-12-18', hrvMs: 40, restingHrBpm: 63, sleepHours: 4.5 },
    ],
    recentSessions: [{ archetype: 'upper_push_pull', durationMinutes: 30 }],
  });
  expect(redDay.targetZone).toBe(1);
  expect(redDay.maxIntensity).toBe(1);
  expect(redDay.archetype).toBe('flow_mobility');
});

test('zone mapping and ride audio cues include Karvonen Zone and BPM range', () => {
  const profile = HeartRate.resolveHeartRateProfile({
    ageYears: 34,
    restingHrBpm: 54,
    maxHrBpm: 184,
    splitModel: 'hybrid',
  });
  const zones = HeartRate.computeKarvonenZones(profile);

  expect(HeartRate.zoneForRideSegment('steady', 'easy', 'zone2_base')).toBe(2);
  expect(HeartRate.zoneForRideSegment('climb', 'hard', 'vo2_4x4')).toBe(5);
  expect(HeartRate.zoneForRideSegment('recovery', 'easy', 'vo2_4x4')).toBe(1);

  const z2 = HeartRate.getZoneBand(zones, 2);
  expect(HeartRate.formatZoneBadge(z2)).toBe('Zone 2 · 132-145 bpm');

  const cue = PlaybackAudio.buildRideSegmentAudio({
    type: 'flat',
    position: 'seated',
    seconds: 300,
    cadenceRpm: [80, 90],
    resistance: [32, 42],
    effort: 'easy',
    targetHrZone: 2,
    targetHrBpm: [z2.minBpm, z2.maxBpm],
  });
  expect(cue.introCue).toContain('Zone 2');
  expect(cue.introCue).toContain('132 to 145');
});

test('scheduler avoids legs after legs yesterday and bike rides the day prior (even if passed newest-first)', () => {
  const profile = HeartRate.resolveHeartRateProfile({
    ageYears: 34,
    restingHrBpm: 54,
    splitModel: 'hybrid',
    autoAdapt: true,
  });

  // Exact scenario: bike rides on Dec 29, legs on Dec 30 -> Dec 31 must prioritize upper body.
  const chronological = HeartRateScheduler.recommendHeartRateSession({
    profile,
    hasBike: true,
    hasPilatesBoard: true,
    recentSessions: [
      {
        date: '2026-12-29',
        completedAt: '2026-12-29T13:00:00.000Z',
        archetype: 'peloton_ride',
        rideStyle: 'zone2_base',
        durationMinutes: 25,
        targetZone: 2,
      },
      {
        date: '2026-12-29',
        completedAt: '2026-12-29T18:00:00.000Z',
        archetype: 'peloton_ride',
        rideStyle: 'zone2_base',
        durationMinutes: 20,
        targetZone: 2,
      },
      {
        date: '2026-12-30',
        completedAt: '2026-12-30T14:00:00.000Z',
        archetype: 'lower_strength',
        durationMinutes: 30,
        targetZone: 2,
      },
    ],
  });
  expect(chronological.archetype).toBe('upper_push_pull');

  // Even when an older client submits sessions in descending (newest-first) order, normalizeRecentSessions fixes it.
  const descendingFromLegacyClient = HeartRateScheduler.recommendHeartRateSession({
    profile,
    hasBike: true,
    hasPilatesBoard: true,
    recentSessions: [
      {
        date: '2026-12-30',
        completedAt: '2026-12-30T14:00:00.000Z',
        archetype: 'lower_strength',
        durationMinutes: 30,
        targetZone: 2,
      },
      {
        date: '2026-12-29',
        completedAt: '2026-12-29T18:00:00.000Z',
        archetype: 'peloton_ride',
        rideStyle: 'zone2_base',
        durationMinutes: 20,
        targetZone: 2,
      },
    ],
  });
  expect(descendingFromLegacyClient.archetype).toBe('upper_push_pull');

  // Legs two days ago + bike ride yesterday also routes to upper body rather than legs again.
  const legsThenBike = HeartRateScheduler.recommendHeartRateSession({
    profile,
    hasBike: true,
    hasPilatesBoard: true,
    recentSessions: [
      { date: '2026-12-29', archetype: 'lower_strength', durationMinutes: 30, targetZone: 2 },
      {
        date: '2026-12-30',
        archetype: 'peloton_ride',
        rideStyle: 'zone2_base',
        durationMinutes: 30,
        targetZone: 2,
      },
    ],
  });
  expect(legsThenBike.archetype).toBe('upper_push_pull');

  // Non-HR fallback rotation also avoids wrapping from peloton_ride directly into lower_strength.
  expect(PlannerTiming.chooseNextArchetype(['peloton_ride'])).toBe('upper_push_pull');
  expect(PlannerTiming.chooseNextArchetype(['peloton_ride', 'lower_strength'])).toBe(
    'upper_push_pull',
  );
});

test('science-backed calendar cadence enforces 48h hard/strength buffers, rest-day clearance, and 5-day active deload', () => {
  const profile = HeartRate.resolveHeartRateProfile({
    ageYears: 34,
    restingHrBpm: 54,
    splitModel: 'hybrid',
    autoAdapt: true,
  });

  // 1. 48h buffer after Z4-Z5 VO2max ride blocks both another hard ride and lower_strength the next day.
  const afterVo2 = HeartRateScheduler.recommendHeartRateSession({
    profile,
    targetDate: '2026-12-31',
    hasBike: true,
    hasPilatesBoard: true,
    recentSessions: [
      {
        date: '2026-12-30',
        archetype: 'peloton_ride',
        rideStyle: 'vo2_4x4',
        durationMinutes: 30,
        targetZone: 4,
      },
    ],
  });
  expect(afterVo2.archetype).toBe('upper_push_pull');

  // 2. Two full rest days clear earlier leg fatigue (72h since legs on Dec 28 -> fresh on Dec 31).
  const afterRestDays = HeartRateScheduler.recommendHeartRateSession({
    profile,
    targetDate: '2026-12-31',
    hasBike: true,
    hasPilatesBoard: true,
    recentSessions: [
      {
        date: '2026-12-27',
        archetype: 'peloton_ride',
        rideStyle: 'zone2_base',
        durationMinutes: 30,
        targetZone: 2,
      },
      {
        date: '2026-12-28',
        archetype: 'lower_strength',
        durationMinutes: 30,
        targetZone: 2,
      },
    ],
  });
  expect(afterRestDays.archetype).toBe('peloton_ride');
  expect(afterRestDays.rideStyle).toBe('zone2_base');

  // 3. 48h upper-body buffer prevents repeating upper_push_pull back-to-back.
  const afterUpper = HeartRateScheduler.recommendHeartRateSession({
    profile,
    targetDate: '2026-12-31',
    hasBike: false,
    hasPilatesBoard: true,
    recentSessions: [
      { date: '2026-12-29', archetype: 'lower_strength', durationMinutes: 30, targetZone: 2 },
      { date: '2026-12-30', archetype: 'upper_push_pull', durationMinutes: 30, targetZone: 2 },
    ],
  });
  expect(afterUpper.archetype).not.toBe('upper_push_pull');

  // 4. Five consecutive non-recovery training days trigger an active Zone 1 mobility deload day.
  const fiveStraight = HeartRateScheduler.recommendHeartRateSession({
    profile,
    targetDate: '2026-12-31',
    hasBike: true,
    hasPilatesBoard: true,
    recentSessions: [
      { date: '2026-12-26', archetype: 'lower_strength', durationMinutes: 30, targetZone: 2 },
      {
        date: '2026-12-27',
        archetype: 'peloton_ride',
        rideStyle: 'zone2_base',
        durationMinutes: 30,
        targetZone: 2,
      },
      { date: '2026-12-28', archetype: 'upper_push_pull', durationMinutes: 30, targetZone: 2 },
      {
        date: '2026-12-29',
        archetype: 'peloton_ride',
        rideStyle: 'vo2_4x4',
        durationMinutes: 30,
        targetZone: 4,
      },
      { date: '2026-12-30', archetype: 'pilates_core', durationMinutes: 30, targetZone: 2 },
    ],
  });
  expect(fiveStraight.archetype).toBe('flow_mobility');
  expect(fiveStraight.targetZone).toBe(1);

  // 5. Rolling 7-day calendar window ignores stale sessions older than 7 days.
  const budget = HeartRateScheduler.summarizeWeeklyZoneBudget(
    [
      {
        date: '2026-12-10',
        archetype: 'peloton_ride',
        rideStyle: 'vo2_4x4',
        durationMinutes: 45,
        targetZone: 4,
      },
      {
        date: '2026-12-29',
        archetype: 'peloton_ride',
        rideStyle: 'zone2_base',
        durationMinutes: 30,
        targetZone: 2,
      },
    ],
    'hybrid',
    '2026-12-31',
  );
  expect(budget.hardCardioSessions).toBe(0);
  expect(budget.zone2Sessions).toBe(1);
});
