import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockSidebar } from '@/src/gallery-block-sidebar';

const Inner = Native.component({
  name: 'NativeSidebarInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSidebar(h)['block-sidebar'](),
});

const Root = Native.component({
  name: 'NativeSidebarTest',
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

test('native sidebar switches layouts and opens sheet', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Sidebars');
      expect(play.root.text()).toContain('Harbour Street');

      yield* play.fire(labelled('Inbox'), 'press');
      expect(play.root.text()).toContain("Can I move Thursday's visit?");

      yield* play.fire(labelled('Open navigation'), 'press');
      expect(play.root.text()).toContain('Waiting on patient');

      yield* play.fire(labelled('Close navigation'), 'press');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
