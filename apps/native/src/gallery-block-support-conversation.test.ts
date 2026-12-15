import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockSupportConversation } from '@/src/gallery-block-support-conversation';

const Inner = Native.component({
  name: 'NativeSupportConversationInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSupportConversation(h)['block-support-conversation'](),
});
const Root = Native.component({
  name: 'NativeSupportConversationTest',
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

test('native support conversation sends a quick reply, receives a reply, and resolves', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Wrong clinic on Tuesday sessions');

      yield* play.fire(labelled('They look right now'), 'press');
      expect(play.root.text()).toContain('Priya is writing');

      yield* TestClock.adjust('2200 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain("never change a clinic's address again");

      yield* play.fire(labelled('Resolve'), 'press');
      expect(play.root.text()).toContain('You marked this resolved');

      yield* play.fire(labelled('Reopen'), 'press');
      expect(play.root.text()).not.toContain('You marked this resolved');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
