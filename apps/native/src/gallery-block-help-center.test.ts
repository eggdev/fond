import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockHelpCenter } from '@/src/gallery-block-help-center';

const Inner = Native.component({
  name: 'NativeHelpCenterInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockHelpCenter(h)['block-help-center'](),
});

const Root = Native.component({
  name: 'NativeHelpCenterTest',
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

test('native help center searches, opens topic and article, and records helpfulness', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('What can we help you with?');

      yield* play.fire(labelled('reminders'), 'press');
      expect(play.root.text()).toContain('Change when reminders are sent');

      yield* play.fire(labelled('Clear search'), 'press');
      yield* play.fire(labelled('Getting started'), 'press');
      expect(play.root.text()).toContain('Set up your first clinic');

      yield* play.fire(labelled('Set up your first clinic'), 'press');
      expect(play.root.text()).toContain('Was this article helpful?');

      yield* play.fire(labelled('Yes'), 'press');
      expect(play.root.text()).toContain(
        'Thank you. Your answer goes straight to the team that writes these.',
      );
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
