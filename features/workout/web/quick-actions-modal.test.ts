import { expect, test } from 'bun:test';

import { WorkoutScreen } from '@features/workout/web/workout-screen';
import { accessClient } from '@repo/access/runtime/client';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as Client from '@repo/sync/ui/client';
import { workoutClient } from '@repo/workout/runtime/client';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Effect, Layer } from 'effect';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

const button = (name: string) => HtmlLocator.role('button', { name });

test('Quick actions is modal, submits a single draft and closes on native cancel or Close', async () => {
  const client = Define.clientOf([accessClient, workoutClient]);
  const pool = Pool.createPool(client.commands, {
    records: client.contracts.flatMap((contract) => contract.records),
    commands: client.contracts.flatMap((contract) => contract.commands),
  });
  pool.load({ lastSyncId: 1, tables: {}, groups: [], meta: {}, pending: [] });
  const dialog = HtmlLocator.role('dialog', { name: 'Quick actions' });

  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(WorkoutScreen, { initialDate: '2026-04-15' });
      yield* play.click(button('Quick actions'));
      expect(HtmlLocator.dialogState(play.root.get(dialog))).toBe('modal');
      expect(button('Gear & streak').all(play.root.container)).toHaveLength(0);
      yield* play.expect(button('Send')).toBeDisabled();
      yield* play.expect(button('Send')).toHaveAttribute('type', 'submit');
      yield* play.fire(HtmlLocator.label('Ask Fond'), 'input', { value: 'Track meal: soup' });
      yield* play.click(button('Send'));
      expect(play.root.text().match(/Meal draft/gu)).toHaveLength(1);
      yield* play.fire(dialog, 'cancel', {});
      expect(dialog.all(play.root.container)).toHaveLength(0);
      yield* play.click(button('Quick actions'));
      yield* play.click(button('Close'));
      expect(dialog.all(play.root.container)).toHaveLength(0);
      yield* play.expect(button('Quick actions')).toExist();
    }).pipe(
      Effect.scoped,
      Effect.provide(
        Layer.mergeAll(TestHost.layer(), Client.ClientSync.layer(pool), WorkoutApi.WorkoutApiNoop),
      ),
    ),
  );
});
