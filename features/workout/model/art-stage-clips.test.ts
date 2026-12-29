import { expect, test } from 'bun:test';

import * as StageClips from '@features/workout/model/art-stage-clips';
import * as FitnessFiles from '@repo/workout/runtime/fitness-files.server';
import type { BasePoses, MotionFile } from '@repo/workout/types/mannequin-core';
import type { PlaybackStep } from '@repo/workout/types/workout';
import * as Skeleton from '@repo/workout/ui/mannequin-skeleton';
import * as Api from '@repo/workout/ui/workout-api';
import { Effect, Layer } from 'effect';

test('a ride still shows the prescribed cadence and bike when motion files are offline', async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const api = yield* Api.WorkoutApi;
      const spec = {
        motionId: '',
        mode: 'reps',
        side: 'both',
        durationS: 45,
        ride: {
          type: 'flat',
          position: 'seated',
          cadenceLo: 80,
          cadenceHi: 80,
          effort: 'moderate',
        },
      } as const;
      const seated = yield* StageClips.loadArtClip(api, spec);
      const standing = yield* StageClips.loadArtClip(api, {
        ...spec,
        ride: { ...spec.ride, position: 'standing', cadenceLo: 60, cadenceHi: 60 },
      });
      return { seated, standing };
    }).pipe(Effect.provide(Api.WorkoutApiNoop)),
  );
  expect(result.seated?.clip.repS).toBeCloseTo(0.75);
  expect(result.standing?.clip.repS).toBeCloseTo(1);
  expect(result.seated?.clip.sceneAt(0)?.props[0]?.type).toBe('stationary_bike');
  result.seated?.clip.track?.setLiveRpm(105, 1);
  expect(result.seated?.clip.track?.stateAt(2).rpm).toBe(105);
});

test('cool-down dynamic motions play in flow mode rather than freezing on hold', async () => {
  const catalog = await Effect.runPromise(FitnessFiles.loadFitnessCatalog());
  const basePoses = (catalog.basePoses as { poses: BasePoses }).poses;
  const mockApi = Layer.succeed(Api.WorkoutApi)({
    available: true,
    generate: () => Effect.succeed({ ok: false, message: 'unused' }),
    adjust: () => Effect.succeed({ ok: false, message: 'unused' }),
    getBasePoses: () => Effect.succeed(basePoses),
    getMotion: (id) =>
      FitnessFiles.loadMotionById(id).pipe(
        Effect.map((m) => m as MotionFile),
        Effect.orElseSucceed(() => null),
      ),
  });

  for (const slug of [
    '90-90-transition',
    '90-90-pigeon-good-morning',
    'pigeon-good-mornings-assisted',
  ]) {
    const step: PlaybackStep = {
      index: 0,
      id: `cd-${slug}`,
      blockId: 'cool',
      blockKind: 'cool_down',
      blockTitle: 'Off-Bike Stretch Cool-Down',
      stepKind: 'exercise',
      pacing: 'timed',
      title: slug,
      exerciseId: slug,
      motionId: slug,
      animationStatus: 'done',
      side: slug === '90-90-transition' ? 'both' : 'left',
      plannedSeconds: 40,
      cues: [],
      audio: { introCue: slug },
    };
    const loaded = await Effect.runPromise(
      Effect.gen(function* () {
        const api = yield* Api.WorkoutApi;
        return yield* StageClips.loadArtClip(api, StageClips.clipSpec(step));
      }).pipe(Effect.provide(mockApi)),
    );
    expect(loaded).not.toBeNull();
    expect(loaded?.clip.playback).toBe('loop');
    if (loaded) {
      expect(
        Math.max(
          Skeleton.meanJointDistance(
            loaded.clip.poseAt(0),
            loaded.clip.poseAt(loaded.clip.spanS * 0.25),
          ),
          Skeleton.meanJointDistance(
            loaded.clip.poseAt(0),
            loaded.clip.poseAt(loaded.clip.spanS * 0.5),
          ),
        ),
      ).toBeGreaterThan(0.05);
    }
  }

  const lizardStep: PlaybackStep = {
    index: 1,
    id: 'cd-lizard',
    blockId: 'cool',
    blockKind: 'cool_down',
    blockTitle: 'Off-Bike Stretch Cool-Down',
    stepKind: 'exercise',
    pacing: 'timed',
    title: 'Lizard Pose',
    exerciseId: 'lizard-pose',
    motionId: 'lizard-pose',
    animationStatus: 'done',
    side: 'left',
    plannedSeconds: 40,
    cues: [],
    audio: { introCue: 'Lizard Pose.' },
  };
  const lizard = await Effect.runPromise(
    Effect.gen(function* () {
      const api = yield* Api.WorkoutApi;
      return yield* StageClips.loadArtClip(api, StageClips.clipSpec(lizardStep));
    }).pipe(Effect.provide(mockApi)),
  );
  expect(lizard?.clip.playback).toBe('hold');
  if (lizard) {
    expect(StageClips.heroElapsedFor(lizard.clip)).toBeGreaterThan(2);
  }
});
