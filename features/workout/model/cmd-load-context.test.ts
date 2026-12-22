import { expect, test } from 'bun:test';

import * as Workout from '@features/workout/model/workout';
import * as Queries from '@features/workout/model/workout-queries';
import * as Access from '@repo/access/contract/access';
import { accessClient } from '@repo/access/runtime/client';
import * as Define from '@repo/sync/contract/define';
import * as Groups from '@repo/sync/contract/engine-groups';
import * as Pool from '@repo/sync/runtime/pool';
import * as Client from '@repo/sync/ui/client';
import * as Contract from '@repo/workout/contract/workout';
import { workoutClient } from '@repo/workout/runtime/client';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Effect, Layer } from 'effect';
import { Component } from 'effect/ui';
import { TestHost } from 'effect/ui/testing';

const Screen = Component.define(Workout.workoutDefinition)
  .make({ ...Workout.workoutLogic, view: (h) => h.el('div') })
  .pipe(Component.provide(Workout.WorkoutLayer));

const actor = { organizationId: 'studio', userId: 'athlete-1' };
const org = Groups.organizationGroup.of(actor.organizationId);
const user = Groups.userGroup.of(actor.userId);
const general = Access.spaceGroup.of(Access.generalSpaceId);
const timestamp = '2026-04-15T12:00:00Z';

function startup() {
  const client = Define.clientOf([accessClient, workoutClient]);
  const pool = Pool.createPool(client.commands, {
    records: client.contracts.flatMap((contract) => contract.records),
    commands: client.contracts.flatMap((contract) => contract.commands),
  });
  const requests: string[] = [];
  pool.onLoadRequest((group) => requests.push(group));
  const layer = Layer.mergeAll(
    TestHost.layer(),
    Client.ClientSync.layer(pool),
    Layer.mock(WorkoutApi.WorkoutApi, {
      available: true,
      generate: () =>
        Effect.succeed({
          ok: true,
          plan: {
            id: 'daily',
            title: 'Daily mobility',
            archetype: 'flow_mobility',
            targetMinutes: 10,
            estimatedSeconds: 600,
            focusAreas: ['hips'],
            blocks: [],
          },
          steps: [],
          swaps: [],
          warnings: [],
        }),
    }),
  );
  return { pool, requests, layer };
}

test('a cold start publishes the date offline and never requests a placeholder profile', async () => {
  const { pool, requests, layer } = startup();
  await Effect.runPromise(
    Effect.gen(function* () {
      const mounted = yield* TestHost.mount(Screen, {});
      yield* TestHost.settle;
      expect(mounted.model()?.todayDate).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
      expect(mounted.model()?.awaitingPlan).toBe(true);
      expect(requests).toEqual([]);
      expect(pool.pendingCount()).toBe(0);
      pool.confirmActor(actor);
      pool.applyGroups([org, user], []);
      yield* TestHost.settle;
      expect(requests).toEqual([general]);
      pool.applyGroups([org, user, general], []);
      yield* TestHost.settle;
      expect(mounted.model()?.awaitingPlan).toBe(false);
      expect(Queries.readPoolSnapshot(pool).queuedWorkouts[0]?.userId).toBe(actor.userId);
    }).pipe(Effect.scoped, Effect.provide(layer)),
  );
});

test('a paged sign-in loads equipment and playback only for a space the person belongs to', async () => {
  const { pool, requests, layer } = startup();
  const home = Access.spaceGroup.of('home');
  await Effect.runPromise(
    Effect.gen(function* () {
      pool.confirmActor(actor);
      pool.applyGroups([], []);
      const mounted = yield* TestHost.mount(Screen, {});
      yield* TestHost.settle;
      expect(requests).toEqual([general]);
      pool.applyGroups(
        [org, user, general],
        [
          {
            syncId: 1,
            transactionId: null,
            changes: [
              ...['another', 'home'].map((id) => ({
                model: Access.spaceRecord.name,
                id,
                action: 'upsert' as const,
                data: { name: id, createdAt: timestamp, updatedAt: timestamp },
                groups: [org],
              })),
              {
                model: Access.membershipRecord.name,
                id: Access.membershipId('home', actor.userId),
                action: 'upsert',
                data: { spaceId: 'home', userId: actor.userId, joinedAt: timestamp },
                groups: [user],
              },
            ],
          },
        ],
      );
      yield* TestHost.settle;
      expect(requests).toEqual([general, home]);
      expect(Queries.readPoolSnapshot(pool).spaceId).toBe('home');
      expect(pool.pendingCount()).toBe(0);
      pool.applyGroups([org, user, general, home], []);
      yield* TestHost.settle;
      expect(mounted.model()?.awaitingPlan).toBe(false);
      expect(Queries.readPoolSnapshot(pool).queuedWorkouts[0]?.userId).toBe(actor.userId);
    }).pipe(Effect.scoped, Effect.provide(layer)),
  );
});

test('a cached workout stays available offline without generating a replacement', async () => {
  const { pool, requests, layer } = startup();
  const date = '2026-04-15';
  pool.confirmActor(actor);
  pool.applyGroups([org, user, general], []);
  pool.run(Contract.saveQueuedWorkout, {
    id: 'cached-plan',
    userId: actor.userId,
    date,
    archetype: 'lower_strength',
    title: 'Cached strength session',
    durationMinutes: 20,
    status: 'queued',
    shortened: false,
    planJson: '{}',
    constraintsJson: '[]',
  });
  pool.load(pool.snapshot());
  await Effect.runPromise(
    Effect.gen(function* () {
      yield* TestHost.mount(Screen, { initialDate: date });
      yield* TestHost.settle;
      expect(requests).toEqual([]);
      expect(Queries.readPoolSnapshot(pool).queuedWorkouts[0]?.title).toBe(
        'Cached strength session',
      );
      expect(pool.pendingCount()).toBe(1);
    }).pipe(Effect.scoped, Effect.provide(layer)),
  );
});
