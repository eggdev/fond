import { expect, test } from 'bun:test';

import * as Fond from '@features/fond/model/fond';
import * as Messages from '@features/fond/model/fond-messages';
import * as Contract from '@repo/fond/contract/fond';
import { fondClient } from '@repo/fond/runtime/client';
import * as Auth from '@repo/identity/ui/auth';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as PoolState from '@repo/sync/testing/pool-state';
import * as Client from '@repo/sync/ui/client';
import { Effect, Layer } from 'effect';
import { Component } from 'effect/ui';
import { TestHost } from 'effect/ui/testing';

function makeFondPool() {
  const client = Define.clientOf([fondClient]);
  return Pool.createPool(
    client.commands,
    {
      records: client.contracts.flatMap((contract) => contract.records),
      commands: client.contracts.flatMap((contract) => contract.commands),
    },
    { stamps: PoolState.testStamps() },
  );
}

const FondHarness = Component.define(Fond.fondDefinition)
  .make({ ...Fond.fondLogic, view: (h) => h.el('div') })
  .pipe(Component.provide(Fond.fondLayers));

test('toggling a habit leaves unsubmitted drafts uncommitted and scopes check-in IDs by spaceId', async () => {
  const pool = makeFondPool();
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const mounted = yield* TestHost.mount(FondHarness, {
          section: 'today',
          activeProfileId: 'maya',
        });
        yield* TestHost.settle;
        mounted.send(Messages.FondMessage.UpdatedWeightDraft({ value: '179' }));
        mounted.send(Messages.FondMessage.ToggledCheckinHabit({ field: 'creatine', value: true }));
        yield* TestHost.settle;
        const [checkinId] = pool.ids(Contract.dailyCheckinRecord);
        expect(checkinId?.startsWith('general:')).toBe(true);
        expect(pool.get(Contract.dailyCheckinRecord, checkinId ?? '')?.weightLb).toBeNull();
        expect(pool.get(Contract.dailyCheckinRecord, checkinId ?? '')?.creatine).toBe(true);
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool), Auth.AuthClientNoop),
      ),
    ),
  );
});

test('FondScreen captures undo snapshots on remove and builds non-colliding member IDs', async () => {
  const pool = makeFondPool();
  pool.run(Contract.upsertProfile, {
    id: 'alex',
    spaceId: 'general',
    name: 'Alex',
    role: 'member',
    initials: 'AL',
    colorSlot: 0,
    phase: 'cut',
    kcalTarget: 2000,
    proteinTarget: 150,
    carbsTarget: 200,
    fatTarget: 65,
    trainingKcalTarget: 2150,
    restKcalTarget: 1850,
    stepsDaily: 8000,
    programId: 'shred-upper-lower-4day',
    avoidList: [],
    setupComplete: true,
  });
  pool.run(Contract.addShoppingItem, {
    spaceId: 'general',
    name: 'Limes',
    quantity: '4',
    aisle: 'produce',
    checked: false,
    note: '',
    addedBy: 'alex',
  });
  const [shoppingId] = pool.ids(Contract.shoppingListItemRecord);

  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const mounted = yield* TestHost.mount(FondHarness, { section: 'pantry' });
        yield* TestHost.settle;
        mounted.send(Messages.FondMessage.RemovedShoppingItem({ id: shoppingId ?? '' }));
        yield* TestHost.settle;
        expect(pool.ids(Contract.shoppingListItemRecord)).toHaveLength(0);
        expect(mounted.model()?.undoBanner?.label).toBe('Removed "Limes".');
        mounted.send(Messages.FondMessage.ClickedUndo());
        yield* TestHost.settle;
        expect(pool.ids(Contract.shoppingListItemRecord)).toHaveLength(1);
        mounted.send(Messages.FondMessage.UpdatedNewMemberName({ value: 'Alex' }));
        mounted.send(Messages.FondMessage.SubmittedNewMember());
        yield* TestHost.settle;
        expect(pool.ids(Contract.householdProfileRecord)).toEqual(
          expect.arrayContaining(['alex', 'alex-2']),
        );
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool), Auth.AuthClientNoop),
      ),
    ),
  );
});
