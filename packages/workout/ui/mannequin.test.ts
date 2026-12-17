import { expect, test } from 'bun:test';

import * as FitnessFiles from '@repo/workout/runtime/fitness-files.server';
import type { BasePoses, MotionFile } from '@repo/workout/types/mannequin-core';
import * as FigureGeometry from '@repo/workout/ui/mannequin-figure-geometry';
import * as FigureRender from '@repo/workout/ui/mannequin-figure-render';
import * as RideTrack from '@repo/workout/ui/mannequin-ride-track';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as MannequinSvg from '@repo/workout/ui/mannequin-svg';
import * as Timeline from '@repo/workout/ui/mannequin-timeline';
import { Effect } from 'effect';

test('mannequin engine builds a timeline frame and renders valid SVG for a real motion clip', async () => {
  const catalog = await Effect.runPromise(FitnessFiles.loadFitnessCatalog());
  const motionRaw = await Effect.runPromise(FitnessFiles.loadMotionById('90-90-get-ups'));
  const basePoses = (catalog.basePoses as { poses: BasePoses }).poses;
  const motion = motionRaw as MotionFile;

  const timeline = Timeline.createTimeline(
    {
      total_s: 30,
      steps: [
        { exercise_id: motion.exercise_id, start_s: 0, end_s: 30, mode: 'reps', side: 'both' },
      ],
    },
    { [motion.exercise_id]: motion },
    basePoses,
  );

  const sample = timeline.frameAt(2.5);
  expect(sample.pose).not.toBeNull();
  if (sample.pose === null) {
    return;
  }
  const frame = FigureRender.buildMannequinFrame({
    pose: sample.pose,
    yaw: sample.yaw ?? Skeleton.CAMERA_YAW.side,
    scene: sample.scene,
    width: 360,
    height: 360,
  });

  expect(frame.ops.length).toBeGreaterThan(15);
  const svg = MannequinSvg.renderFrameToSvgString(frame);
  expect(svg.startsWith('<svg ')).toBe(true);
  expect(svg.endsWith('</svg>')).toBe(true);
});

test('peloton ride track drives live RPM continuously and produces valid rider poses', () => {
  const track = RideTrack.createTrack()
    .add(0, { type: 'warm_up', position: 'seated', cadence_rpm: [80, 90], effort: 'easy' })
    .add(180, { type: 'climb', position: 'standing', cadence_rpm: [65, 75], effort: 'hard' });

  const seated = track.stateAt(60);
  expect(seated.standing).toBe(0);
  expect(seated.rpm).toBe(85);

  track.setLiveRpm(96, 60);
  expect(track.stateAt(61).rpm).toBe(96);

  const pose = Skeleton.RIDER.pose(track.stateAt(200));
  expect(pose.head[1]).toBeGreaterThan(pose.pelvis[1]);
});

test('orbit drag rotates a full 360 degrees across stage width and normalizes angles', () => {
  const start = Skeleton.CAMERA_YAW.three_quarter;
  const fullSpinLeft = FigureGeometry.orbitYaw(start, -400, 400);
  expect(fullSpinLeft - start).toBe(360);
  const fullSpinRight = FigureGeometry.orbitYaw(start, 400, 400);
  expect(start - fullSpinRight).toBe(360);
  expect(FigureGeometry.normalizeOrbitYaw(-45)).toBe(315);
  expect(FigureGeometry.normalizeOrbitYaw(405)).toBe(45);
});
