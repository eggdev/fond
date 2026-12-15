import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockSpendAlert } from '@/src/gallery-block-spend-alert';

const Inner = Native.component({
  name: 'NativeSpendAlertInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSpendAlert(h)['block-spend-alert'](),
});
const Root = Native.component({
  name: 'NativeSpendAlertTest',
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

test('native spend alert updates budget status, threshold, and channels', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Reminder text budget');
      expect(play.root.text()).toContain('Alert likely');
      expect(play.root.text()).toContain('To email, team chat');

      yield* play.fire(labelled('Monthly budget'), 'input', { value: '300' });
      expect(play.root.text()).toContain('On track');

      yield* play.fire(labelled('Increase alert threshold'), 'press');
      expect(play.root.text()).toContain('85%');

      yield* play.fire(labelled('Text message'), 'change', { checked: true });
      expect(play.root.text()).toContain('To email, team chat, text');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
