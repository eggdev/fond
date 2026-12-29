import { expect, test } from 'bun:test';

import * as FitnessFiles from '@repo/workout/runtime/fitness-files.server';
import type { BasePoses, MotionFile } from '@repo/workout/types/mannequin-core';
import * as MannequinBreath from '@repo/workout/ui/mannequin-breath';
import * as MannequinClips from '@repo/workout/ui/mannequin-clips';
import * as FigureGeometry from '@repo/workout/ui/mannequin-figure-geometry';
import * as FigureRender from '@repo/workout/ui/mannequin-figure-render';
import * as RideTrack from '@repo/workout/ui/mannequin-ride-track';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as MannequinSvg from '@repo/workout/ui/mannequin-svg';
import * as Timeline from '@repo/workout/ui/mannequin-timeline';
import * as Vec from '@repo/workout/ui/mannequin-vec';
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

test('clip framing dead zone keeps body and floor fixed across a full leg-kick cycle', async () => {
  const catalog = await Effect.runPromise(FitnessFiles.loadFitnessCatalog());
  const motionRaw = await Effect.runPromise(
    FitnessFiles.loadMotionById('single-leg-bridge-with-leg-kick'),
  );
  const basePoses = (catalog.basePoses as { poses: BasePoses }).poses;
  const motion = motionRaw as MotionFile;
  const clip = MannequinClips.createClip(motion, basePoses, { mode: 'reps', side: 'both' });
  const framing = FigureRender.computeClipFraming(clip);
  const yaw = Skeleton.CAMERA_YAW[clip.camera];
  const span = clip.spanS || clip.repS || 2;

  let firstFloor: readonly [number, number] | null = null;
  let firstScale: number | null = null;
  for (let i = 0; i <= 16; i += 1) {
    const t = (span * i) / 16;
    const frame = FigureRender.buildMannequinFrame({
      pose: clip.poseAt(t),
      yaw,
      scene: clip.sceneAt(t),
      framing,
      width: 520,
      height: 390,
      showFloor: true,
    });
    const floorOp = frame.ops.find((op) => op.kind === 'floorLines');
    expect(floorOp?.kind).toBe('floorLines');
    if (floorOp?.kind !== 'floorLines') {
      continue;
    }
    const anchor = floorOp.segments[0]?.[0];
    expect(anchor).toBeDefined();
    if (!anchor) {
      continue;
    }
    if (firstFloor === null || firstScale === null) {
      firstFloor = anchor;
      firstScale = frame.scale;
    } else {
      expect(Math.abs(anchor[0] - firstFloor[0])).toBeLessThan(0.01);
      expect(Math.abs(anchor[1] - firstFloor[1])).toBeLessThan(0.01);
      expect(Math.abs(frame.scale - firstScale)).toBeLessThan(0.01);
    }
  }
});

test('stabilized IK eliminates knee and elbow pole-flip jumps on downward-dog-to-high-plank', async () => {
  const catalog = await Effect.runPromise(FitnessFiles.loadFitnessCatalog());
  const motionRaw = await Effect.runPromise(
    FitnessFiles.loadMotionById('downward-dog-to-high-plank'),
  );
  const basePoses = (catalog.basePoses as { poses: BasePoses }).poses;
  const clip = MannequinClips.createClip(motionRaw as MotionFile, basePoses, {
    mode: 'reps',
    side: 'both',
  });

  let prev = clip.poseAt(0);
  let maxKneeStep = 0;
  let maxElbowStep = 0;
  for (let ms = 10; ms <= 2000; ms += 10) {
    const next = clip.poseAt(ms / 1000);
    maxKneeStep = Math.max(
      maxKneeStep,
      Vec.length(Vec.sub(next.knee_l, prev.knee_l)),
      Vec.length(Vec.sub(next.knee_r, prev.knee_r)),
    );
    maxElbowStep = Math.max(
      maxElbowStep,
      Vec.length(Vec.sub(next.elbow_l, prev.elbow_l)),
      Vec.length(Vec.sub(next.elbow_r, prev.elbow_r)),
    );
    prev = next;
  }
  expect(maxKneeStep).toBeLessThan(0.03);
  expect(maxElbowStep).toBeLessThan(0.03);
});

test('breath and coaching analyzer derives grip modes, anchors, and inhale/brace/exhale cycle', async () => {
  const catalog = await Effect.runPromise(FitnessFiles.loadFitnessCatalog());
  const squatRaw = await Effect.runPromise(FitnessFiles.loadMotionById('dumbbell-front-squat'));
  const basePoses = (catalog.basePoses as { poses: BasePoses }).poses;
  const clip = MannequinClips.createClip(squatRaw as MotionFile, basePoses, {
    mode: 'reps',
    side: 'both',
  });

  const meta = MannequinBreath.analyzeClipCoaching(clip, {
    isRide: false,
    motionId: 'dumbbell-front-squat',
  });
  expect(meta.hasDumbbells).toBe(true);
  expect(meta.handPose).toBe('grip');
  expect(meta.plantedAnchors).toContain('ankle_l');

  const repS = clip.repS || clip.spanS || 2.6;
  expect(MannequinBreath.sampleBreathState(clip, repS * 0.2, false).phase).toBe('inhale');
  expect(MannequinBreath.sampleBreathState(clip, repS * 0.5, false).phase).toBe('brace');
  expect(MannequinBreath.sampleBreathState(clip, repS * 0.8, false).phase).toBe('exhale');
});

test('hold, once, and two-keyframe bilateral motions animate continuously', async () => {
  const catalog = await Effect.runPromise(FitnessFiles.loadFitnessCatalog());
  const basePoses = (catalog.basePoses as { poses: BasePoses }).poses;

  for (const slug of ['lizard-pose', 'hero-pose']) {
    const raw = (await Effect.runPromise(FitnessFiles.loadMotionById(slug))) as MotionFile;
    const clip = MannequinClips.createClip(raw, basePoses, { mode: 'flow', side: 'left' });
    const entry = clip.poseAt(0);
    const held = clip.poseAt(clip.spanS * 0.5);
    expect(Skeleton.meanJointDistance(entry, held)).toBeGreaterThan(0.05);
  }

  const vinyasa = (await Effect.runPromise(FitnessFiles.loadMotionById('vinyasa'))) as MotionFile;
  const vinyasaClip = MannequinClips.createClip(vinyasa, basePoses, {
    mode: 'flow',
    side: 'both',
  });
  expect(vinyasaClip.playback).toBe('loop');
  expect(
    Skeleton.meanJointDistance(vinyasaClip.poseAt(20), vinyasaClip.poseAt(22.5)),
  ).toBeGreaterThan(0.05);

  for (const slug of ['downward-walk-outs', 'forward-fold-sways']) {
    const raw = (await Effect.runPromise(FitnessFiles.loadMotionById(slug))) as MotionFile;
    const clip = MannequinClips.createClip(raw, basePoses, { mode: 'flow', side: 'left' });
    expect(clip.playback).toBe('loop');
    expect(
      Skeleton.meanJointDistance(clip.poseAt(0), clip.poseAt(clip.spanS * 0.5)),
    ).toBeGreaterThan(0.03);
  }
});
