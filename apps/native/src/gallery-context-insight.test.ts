import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryContextInsight } from '@/src/gallery-context-insight';

const Inner = Native.component({
  name: 'NativeGalleryContextInsightInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view.children(
      galleryContextInsight(h)['context-cards'](),
      galleryContextInsight(h)['insight-cards'](),
    ),
});

const Gallery = Native.component({
  name: 'NativeGalleryContextInsightRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const byLabel = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

test('native context-cards and insight-cards render and support card interactions', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* Play.make(Gallery, {});
        yield* TestHost.settle;

        const initialText = play.root.text();
        expect(initialText).toContain('All chunks');
        expect(initialText).toContain('Vendor onboarding rule');
        expect(initialText).toContain('Pricing note');
        expect(initialText).toContain('1,250 characters');
        expect(initialText).toContain('Insights');
        expect(initialText).toContain('Mint Chip');

        // Navigate to Anomaly card and toggle Usage
        const next = byLabel('Next insight');
        expect(play.root.get(next).props?.['accessibilityRole']).toBe('button');
        yield* play.fire(next, 'press');
        yield* TestHost.settle;
        expect(play.root.text()).toContain('High freezer spend');
        expect(play.root.text()).toContain('$2,112 threshold');

        yield* play.fire(byLabel('Usage'), 'press');
        yield* TestHost.settle;
        expect(play.root.text()).toContain('82 kWh threshold');

        // Navigate to Allocation card and select Chocolate segment
        yield* play.fire(next, 'press');
        yield* TestHost.settle;
        expect(play.root.text()).toContain('Vanilla allocation');
        expect(play.root.text()).toContain('$51,785');

        yield* play.fire(byLabel('Chocolate: 22.8%'), 'press');
        yield* TestHost.settle;
        expect(play.root.text()).toContain('$16,278');
      }),
    ).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')))),
  ));
