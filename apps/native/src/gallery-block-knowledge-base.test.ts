import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockKnowledgeBase } from '@/src/gallery-block-knowledge-base';

const Inner = Native.component({
  name: 'NativeKnowledgeBaseInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockKnowledgeBase(h)['block-knowledge-base'](),
});

const Root = Native.component({
  name: 'NativeKnowledgeBaseTest',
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

test('native knowledge base removes/undoes a source and switches to test tab', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Clinic handbook');
      expect(play.root.text()).toContain('Cancellation and no-show policy.pdf');

      yield* play.fire(
        labelled('Remove Cancellation and no-show policy.pdf from the knowledge base'),
        'press',
      );
      expect(play.root.text()).toContain('Removed Cancellation and no-show policy.pdf.');

      yield* play.fire(labelled('Undo'), 'press');
      expect(play.root.text()).toContain('Cancellation and no-show policy.pdf');

      yield* play.fire(labelled('Test a question'), 'press');
      expect(play.root.text()).toContain('What is the no-show fee?');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
