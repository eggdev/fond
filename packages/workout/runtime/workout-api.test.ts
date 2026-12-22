import { expect, spyOn, test } from 'bun:test';

import { WorkoutApiWeb } from '@repo/workout/runtime/workout-api';
import * as Api from '@repo/workout/ui/workout-api';
import { Effect } from 'effect';

test('a failed or malformed motion can be retried and only a valid clip is cached', async () => {
  const motion = { exercise_id: 'retry-movement', cycle_s: 2, loop: 'cycle' } as const;
  const requests = spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(Response.json(motion));
  try {
    await Effect.runPromise(
      Effect.gen(function* () {
        const api = yield* Api.WorkoutApi;
        const load = () => api.getMotion(motion.exercise_id);
        const unavailable = yield* load();
        const malformed = yield* load();
        const recovered = yield* load();
        const cached = yield* load();
        expect(unavailable).toBeNull();
        expect(malformed).toBeNull();
        expect(recovered).toEqual(motion);
        expect(cached).toEqual(motion);
      }).pipe(Effect.provide(WorkoutApiWeb())),
    );
    expect(requests).toHaveBeenCalledTimes(3);
  } finally {
    requests.mockRestore();
  }
});
