import { expect, test } from 'bun:test';

import * as QueuedWorkoutRepo from '@repo/workout/repo/queued-workout';
import * as FitnessFiles from '@repo/workout/runtime/fitness-files.server';
import * as Adjust from '@repo/workout/service/adjust';
import * as AdjustParse from '@repo/workout/service/adjust-parse';
import * as LibraryFilter from '@repo/workout/service/library-filter';
import * as Planner from '@repo/workout/service/planner';
import * as HeartRateScheduler from '@repo/workout/types/heart-rate-scheduler';
import type { BasePoses, MotionFile } from '@repo/workout/types/mannequin-core';
import type { HouseholdEquipment, WorkoutArchetype } from '@repo/workout/types/workout';
import * as FigureRender from '@repo/workout/ui/mannequin-figure-render';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as MannequinSvg from '@repo/workout/ui/mannequin-svg';
import * as Timeline from '@repo/workout/ui/mannequin-timeline';
import { Effect } from 'effect';

test('all 20 pilates_board exercises load, satisfy slider countsAs without high anchors, and render SVG motions', async () => {
  const catalog = await Effect.runPromise(FitnessFiles.loadFitnessCatalog());
  const basePoses = (catalog.basePoses as { poses: BasePoses }).poses;

  const boardExercises = catalog.library.exercises.filter((ex) =>
    ex.equipment.some((opt) => opt.some((req) => req.item === 'pilates_board')),
  );
  expect(boardExercises.length).toBe(20);

  const boardOnlyEquip: HouseholdEquipment = {
    pilates_board: { count: 1, note: 'LhanelFit Pilates Reformer Set' },
  };
  const sliderCurl = catalog.library.byId.get('hamstring-curl-slider');
  expect(sliderCurl).toBeDefined();
  if (sliderCurl) {
    expect(
      LibraryFilter.matchEquipmentOption(sliderCurl, boardOnlyEquip, catalog.library.countsAs),
    ).toBe(0);
  }
  const highAnchorPulldown = catalog.library.byId.get('banded-lat-pull-down');
  expect(highAnchorPulldown).toBeDefined();
  if (highAnchorPulldown) {
    expect(
      LibraryFilter.matchEquipmentOption(
        highAnchorPulldown,
        boardOnlyEquip,
        catalog.library.countsAs,
      ),
    ).toBeUndefined();
  }

  for (const ex of boardExercises) {
    expect(ex.animation.status).toBe('done');
    expect(ex.animation.motionId).toBe(ex.id);
    const raw = await Effect.runPromise(FitnessFiles.loadMotionById(ex.id));
    const motion = raw as MotionFile;
    expect(motion.props?.some((p) => p.type === 'pilates_board')).toBe(true);

    const timeline = Timeline.createTimeline(
      {
        total_s: 20,
        steps: [
          { exercise_id: motion.exercise_id, start_s: 0, end_s: 20, mode: 'reps', side: 'both' },
        ],
      },
      { [motion.exercise_id]: motion },
      basePoses,
    );
    const sample = timeline.frameAt(1.2);
    expect(sample.pose).not.toBeNull();
    if (!sample.pose) {
      continue;
    }
    const frame = FigureRender.buildMannequinFrame({
      pose: sample.pose,
      yaw: sample.yaw ?? Skeleton.CAMERA_YAW.side,
      scene: sample.scene,
      width: 360,
      height: 360,
    });
    const svg = MannequinSvg.renderFrameToSvgString(frame);
    expect(svg.startsWith('<svg ')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
  }
});

test('pilates_core planner generates valid sessions with and without the board, and respects rotation', async () => {
  const catalog = await Effect.runPromise(FitnessFiles.loadFitnessCatalog());

  for (const targetMinutes of [15, 25, 35]) {
    const plan = await Effect.runPromise(
      Planner.generateCohesiveSession(catalog.library, catalog.defaultEquipment, {
        archetype: 'pilates_core',
        targetMinutes,
        seed: targetMinutes,
      }),
    );
    expect(plan.archetype).toBe('pilates_core');
    expect(plan.title).toBe('Pilates Board Core & Full-Body Sculpt');
    const itemIds = plan.blocks.flatMap((b) =>
      'items' in b ? b.items.map((i) => i.exerciseId) : [],
    );
    expect(itemIds.some((id) => id.startsWith('pilates-board-'))).toBe(true);
  }

  const withoutBoard: HouseholdEquipment = {
    ...catalog.defaultEquipment,
    pilates_board: { count: 0 },
  };
  const fallbackPlan = await Effect.runPromise(
    Planner.generateCohesiveSession(catalog.library, withoutBoard, {
      archetype: 'pilates_core',
      targetMinutes: 25,
      seed: 5,
    }),
  );
  expect(fallbackPlan.archetype).toBe('pilates_core');
  expect(fallbackPlan.title).toBe('Core Control & Low-Impact Sculpt');

  const nextWithBoard = await Effect.runPromise(
    Planner.generateCohesiveSession(catalog.library, catalog.defaultEquipment, {
      recentArchetypes: ['upper_push_pull'],
      targetMinutes: 25,
      seed: 3,
    }),
  );
  expect(nextWithBoard.archetype).toBe('pilates_core');

  const nextWithoutBoard = await Effect.runPromise(
    Planner.generateCohesiveSession(catalog.library, withoutBoard, {
      recentArchetypes: ['upper_push_pull'],
      targetMinutes: 25,
      seed: 3,
    }),
  );
  expect(nextWithoutBoard.archetype).toBe('flow_mobility');
});

test('heart-rate scheduler routes amber readiness and green rotation to pilates_core when board is present', () => {
  const profile = {
    ageYears: 34,
    restingHrBpm: 54,
    maxHrBpm: 184,
    maxHrSource: 'manual' as const,
    restingHrSource: 'manual' as const,
    splitModel: 'hybrid' as const,
    autoAdapt: true,
  };
  const amberVitals = [
    { date: '2026-12-15', restingHrBpm: 54, hrvMs: 66, sleepHours: 7.5 },
    { date: '2026-12-16', restingHrBpm: 54, hrvMs: 67, sleepHours: 7.6 },
    { date: '2026-12-17', restingHrBpm: 55, hrvMs: 65, sleepHours: 7.4 },
    { date: '2026-12-18', restingHrBpm: 54, hrvMs: 66, sleepHours: 7.5 },
    { date: '2026-12-19', restingHrBpm: 54, hrvMs: 66, sleepHours: 7.5 },
    { date: '2026-12-20', restingHrBpm: 56, hrvMs: 59, sleepHours: 6.4 },
  ];

  const amberAfterBike = HeartRateScheduler.recommendHeartRateSession({
    profile,
    vitals: amberVitals,
    recentSessions: [{ archetype: 'peloton_ride', rideStyle: 'zone2_base', durationMinutes: 30 }],
    hasBike: true,
    hasPilatesBoard: true,
  });
  expect(amberAfterBike.readiness.level).toBe('amber');
  expect(amberAfterBike.archetype).toBe('pilates_core');
  expect(amberAfterBike.targetZone).toBe(2);

  const greenStrength = HeartRateScheduler.recommendHeartRateSession({
    profile,
    recentSessions: [
      { archetype: 'peloton_ride', rideStyle: 'zone2_base', durationMinutes: 30, targetZone: 2 },
      { archetype: 'peloton_ride', rideStyle: 'zone2_base', durationMinutes: 30, targetZone: 2 },
      { archetype: 'peloton_ride', rideStyle: 'vo2_4x4', durationMinutes: 30, targetZone: 4 },
      { archetype: 'upper_push_pull', durationMinutes: 30, targetZone: 2 },
    ],
    hasBike: true,
    hasPilatesBoard: true,
  });
  expect(greenStrength.archetype).toBe('pilates_core');
});

test('constraint parser and adjuster handle pilates board only and skip pilates board phrases', async () => {
  const onlyConstraint = AdjustParse.parseConstraintText('pilates board only today');
  expect(onlyConstraint.onlyEquipment).toEqual(['pilates_board']);

  const skipConstraint = AdjustParse.parseConstraintText('no pilates board today');
  expect(skipConstraint.withoutEquipment).toEqual(['pilates_board']);

  const catalog = await Effect.runPromise(FitnessFiles.loadFitnessCatalog());
  const plan = await Effect.runPromise(
    Planner.generateCohesiveSession(catalog.library, catalog.defaultEquipment, {
      archetype: 'pilates_core',
      targetMinutes: 25,
      seed: 13,
    }),
  );
  const adjusted = await Effect.runPromise(
    Adjust.adjustSessionPlan(plan, catalog.library, catalog.defaultEquipment, skipConstraint),
  );
  const remainingIds = adjusted.plan.blocks.flatMap((b) =>
    'items' in b ? b.items.map((i) => i.exerciseId) : [],
  );
  expect(remainingIds.some((id) => id.startsWith('pilates-board-'))).toBe(false);
});

test('older-copy queued workouts with legacy archetypes and new pilates_core round-trip cleanly', () => {
  const archetypes: ReadonlyArray<WorkoutArchetype> = [
    'lower_strength',
    'upper_push_pull',
    'flow_mobility',
    'posterior_conditioning',
    'peloton_ride',
    'pilates_core',
  ];
  for (const archetype of archetypes) {
    const row = QueuedWorkoutRepo.toRow(
      {
        id: `q-${archetype}`,
        userId: 'user-1',
        date: '2026-12-26',
        archetype,
        title: `Session ${archetype}`,
        durationMinutes: 25,
        status: 'queued',
        shortened: false,
        planJson: '{}',
        constraintsJson: '[]',
        updatedAt: '2026-12-26T16:00:00.000Z',
      },
      'org-1',
    );
    expect(QueuedWorkoutRepo.toRecord(row).archetype).toBe(archetype);
  }
});
