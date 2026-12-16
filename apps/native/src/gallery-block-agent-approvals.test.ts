import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockAgentApprovals } from '@/src/gallery-block-agent-approvals';

const Inner = Native.component({
  name: 'NativeApprovalsInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAgentApprovals(h)['block-agent-approvals'](),
});
const Root = Native.component({
  name: 'NativeApprovalsTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

test('native approvals bring a request forward, answer it, settle it and undo it', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('5 waiting for a decision');
      expect(play.root.get(labelled('Request: Send reminder texts to 42 patients'))).toBeDefined();

      yield* play.fire(labelled('Refund a booking deposit'), 'press');
      expect(play.root.get(labelled('Request: Refund a booking deposit'))).toBeDefined();

      yield* play.fire(labelled('Approve'), 'press');
      expect(play.root.text()).toContain('4 waiting for a decision');
      expect(play.root.text()).toContain('Approving');
      expect(play.root.text()).toContain('Sending answers');

      yield* TestClock.adjust('900 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Approved');
      expect(play.root.text()).toContain('Press Undo to take it back.');

      yield* play.fire(labelled('Undo: Refund a booking deposit'), 'press');
      expect(play.root.text()).toContain('5 waiting for a decision');
      expect(play.root.get(labelled('Request: Refund a booking deposit'))).toBeDefined();
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native approvals edit an argument and open the rules list', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(labelled('Edit send at'), 'press');
      const field = labelled('Send at for messages.send_batch');
      yield* play.fire(field, 'input', { value: '18:15 today' });
      yield* play.fire(field, 'submit');
      expect(play.root.text()).toContain('18:15 today');
      expect(play.root.text()).not.toContain('17:30 today');

      yield* play.fire(labelled('Allow rules'), 'press');
      expect(play.root.text()).toContain('diary.read');
      yield* play.fire(labelled('Remove the rule for diary.read'), 'press');
      expect(play.root.text()).not.toContain('diary.read');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
