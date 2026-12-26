import { expect, test } from 'bun:test';

import * as WorkoutRoutes from '@repo/workout/runtime/routes.server';
import * as LibraryParse from '@repo/workout/service/library-parse';
import { Effect } from 'effect';
import { HttpServerRequest, HttpServerResponse } from 'effect/http';

async function invokeRoute(
  route: (typeof WorkoutRoutes.workoutRoutes)[number],
  pathAndQuery: string,
  body?: unknown,
) {
  const init: RequestInit = {
    method: route.method,
    ...(body === undefined
      ? {}
      : {
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        }),
  };
  const webRequest = new Request(`http://127.0.0.1${pathAndQuery}`, init);
  const request = HttpServerRequest.fromWeb(webRequest);
  const response = await Effect.runPromise(route.handle(request));
  const webResponse = HttpServerResponse.toWeb(response);
  const json: unknown = await webResponse.json();
  return { status: webResponse.status, json };
}

test('GET /api/workout/catalog returns sanitized Silver catalog with zero _source leaks', async () => {
  const { status, json } = await invokeRoute(WorkoutRoutes.catalogHandler, '/api/workout/catalog');
  expect(status).toBe(200);
  const payload = json as {
    totalExercises: number;
    availableCount: number;
    exercises: unknown[];
    blockKinds: unknown;
    positionTransitions: unknown;
  };
  expect(payload.totalExercises).toBe(1405);
  expect(payload.availableCount).toBeGreaterThan(200);
  expect(LibraryParse.findSourceKeyPaths(payload.exercises)).toEqual([]);
});

test('GET /api/workout/motion/:id serves valid motions, rejects traversal with 400, and returns 404 when absent', async () => {
  const valid = await invokeRoute(WorkoutRoutes.motionHandler, '/api/workout/motion/90-90-get-ups');
  expect(valid.status).toBe(200);
  expect((valid.json as { exercise_id: string }).exercise_id).toBe('90-90-get-ups');

  const traversal = await invokeRoute(
    WorkoutRoutes.motionHandler,
    '/api/workout/motion/..%2Fequipment',
  );
  expect(traversal.status).toBe(400);

  const badSlug = await invokeRoute(WorkoutRoutes.motionHandler, '/api/workout/motion/Bad_Slug');
  expect(badSlug.status).toBe(400);

  const missing = await invokeRoute(
    WorkoutRoutes.motionHandler,
    '/api/workout/motion/nonexistent-motion-xyz',
  );
  expect(missing.status).toBe(404);
});

test('POST /api/workout/generate and POST /api/workout/adjust handle calf soreness and low-energy shorten', async () => {
  const generated = await invokeRoute(WorkoutRoutes.generateHandler, '/api/workout/generate', {
    date: '2026-10-28',
    archetype: 'lower_strength',
    minutes: 30,
    seed: 7,
  });
  expect(generated.status).toBe(200);
  const genPayload = generated.json as {
    plan: { archetype: string; blocks: unknown[]; targetMinutes: number };
    steps: { title: string }[];
  };
  expect(genPayload.plan.archetype).toBe('lower_strength');
  expect(genPayload.steps.length).toBeGreaterThan(5);

  const calfAdjusted = await invokeRoute(WorkoutRoutes.adjustHandler, '/api/workout/adjust', {
    plan: genPayload.plan,
    constraintText: 'my calf is sore',
  });
  expect(calfAdjusted.status).toBe(200);
  const calfPayload = calfAdjusted.json as {
    plan: { blocks: { kind: string; items?: { exerciseId: string }[] }[] };
    steps: unknown[];
  };
  expect(calfPayload.steps.length).toBeGreaterThan(5);

  const lowEnergy = await invokeRoute(WorkoutRoutes.adjustHandler, '/api/workout/adjust', {
    plan: genPayload.plan,
    constraintText: 'low energy 15 min',
  });
  expect(lowEnergy.status).toBe(200);
  const shortPayload = lowEnergy.json as {
    plan: { targetMinutes: number; title: string };
    steps: unknown[];
  };
  expect(shortPayload.plan.targetMinutes).toBeLessThanOrEqual(15);
  expect(shortPayload.plan.title).toContain('Shortened');
  expect(shortPayload.steps.length).toBeGreaterThan(3);
});

test('POST /api/workout/generate returns Karvonen HR prescription and Zone 2 / 4x4 step targets', async () => {
  const z2 = await invokeRoute(WorkoutRoutes.generateHandler, '/api/workout/generate', {
    date: '2026-12-21',
    archetype: 'peloton_ride',
    rideStyle: 'zone2_base',
    minutes: 30,
    seed: 11,
    heartRateProfile: { ageYears: 34, restingHrBpm: 54, maxHrBpm: 184, splitModel: 'hybrid' },
  });
  expect(z2.status).toBe(200);
  const z2Json = z2.json as {
    plan: { hrPrescription?: { targetZone: number; minBpm: number; maxBpm: number } };
    steps: { title: string; targetHrZone?: number; targetHrBpm?: [number, number] }[];
  };
  expect(z2Json.plan.hrPrescription?.targetZone).toBe(2);
  expect(z2Json.plan.hrPrescription?.minBpm).toBe(132);
  expect(z2Json.plan.hrPrescription?.maxBpm).toBe(145);
  expect(z2Json.steps.some((s) => s.targetHrZone === 2 && s.targetHrBpm?.[0] === 132)).toBe(true);

  const vo2 = await invokeRoute(WorkoutRoutes.generateHandler, '/api/workout/generate', {
    date: '2026-12-21',
    archetype: 'peloton_ride',
    rideStyle: 'vo2_4x4',
    minutes: 35,
    seed: 11,
    heartRateProfile: { ageYears: 34, restingHrBpm: 54, maxHrBpm: 184, splitModel: 'hybrid' },
  });
  expect(vo2.status).toBe(200);
  const vo2Json = vo2.json as {
    plan: { hrPrescription?: { targetZone: number } };
    steps: { targetHrZone?: number; targetHrBpm?: [number, number] }[];
  };
  expect(vo2Json.plan.hrPrescription?.targetZone).toBe(4);
  expect(vo2Json.steps.some((s) => s.targetHrZone === 5 && s.targetHrBpm?.[1] === 184)).toBe(true);
});

test('POST /api/workout/generate builds a pilates_core session and GET /api/workout/motion serves board clips', async () => {
  const pilates = await invokeRoute(WorkoutRoutes.generateHandler, '/api/workout/generate', {
    date: '2026-12-26',
    archetype: 'pilates_core',
    minutes: 25,
    seed: 19,
  });
  expect(pilates.status).toBe(200);
  const payload = pilates.json as {
    plan: { archetype: string; title: string; blocks: { kind: string }[] };
    steps: { exerciseId: string | null; motionId: string | null }[];
  };
  expect(payload.plan.archetype).toBe('pilates_core');
  expect(payload.plan.title).toContain('Pilates Board');
  expect(payload.steps.some((s) => s.exerciseId?.startsWith('pilates-board-'))).toBe(true);

  const motion = await invokeRoute(
    WorkoutRoutes.motionHandler,
    '/api/workout/motion/pilates-board-kneeling-rollout',
  );
  expect(motion.status).toBe(200);
  expect((motion.json as { exercise_id: string }).exercise_id).toBe(
    'pilates-board-kneeling-rollout',
  );
});
