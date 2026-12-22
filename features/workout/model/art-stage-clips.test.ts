import { expect, test } from 'bun:test';

import * as StageClips from '@features/workout/model/art-stage-clips';
import * as Api from '@repo/workout/ui/workout-api';
import { Effect } from 'effect';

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
});
