import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { ixPagination } from '@repo/design-system/ui/native/ix-pagination';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryIxNavSteps } from '@/src/gallery-ix-nav-steps';

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

const labelledButton = (label: string) =>
  Locator.make(`button:${label}`, (root) =>
    Locator.elements(root).filter(
      (node) =>
        node.props?.['accessibilityLabel'] === label &&
        node.props?.['accessibilityRole'] === 'button',
    ),
  );

const makeRoot = (
  name: string,
  pick: 'ix-segmented-control' | 'ix-pagination' | 'ix-wizard-steps',
) => {
  const Inner = Native.component({
    name: `${name}Inner`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryIxNavSteps(h)[pick](),
  });
  return Native.component({
    name,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

const SegmentedRoot = makeRoot('IxSegmentedNativeRoot', 'ix-segmented-control');
const PaginationRoot = makeRoot('IxPaginationNativeRoot', 'ix-pagination');
const WizardRoot = makeRoot('IxWizardNativeRoot', 'ix-wizard-steps');

const SinglePaginationInner = Native.component({
  name: 'IxSinglePaginationNativeInner',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => ixPagination(h, { key: 'single', label: 'Pages', count: 3, defaultPage: 1 }),
});

const SinglePaginationRoot = Native.component({
  name: 'IxSinglePaginationNativeRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => SinglePaginationInner(h, {}) }),
});

test('native ix-segmented-control selects segments and ignores disabled options', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(SegmentedRoot, {});
      yield* play.expect(Locator.text('Layout: list')).toExist();
      expect(play.root.get(labelled('Week')).props?.['accessibilityState']).toMatchObject({
        checked: true,
      });
      expect(play.root.get(labelled('Board')).props?.['accessibilityState']).toMatchObject({
        disabled: true,
      });

      yield* play.fire(labelled('Grid'), 'press');
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Layout: grid')).toExist();
      expect(play.root.get(labelled('Grid')).props?.['accessibilityState']).toMatchObject({
        checked: true,
      });
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<void, unknown, never>,
  );
});

test('native ix-pagination steps between pages and enforces disabled bounds', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const galleryPlay = yield* Play.make(PaginationRoot, {});
      yield* galleryPlay.expect(labelled('Results pages')).toExist();
      yield* galleryPlay.expect(labelled('Wide pages')).toExist();

      const play = yield* Play.make(SinglePaginationRoot, {});
      expect(play.root.get(labelled('Previous page')).props?.['accessibilityState']).toMatchObject({
        disabled: true,
      });
      expect(play.root.get(labelled('Page 1')).props?.['accessibilityState']).toMatchObject({
        selected: true,
      });

      yield* play.fire(labelled('Next page'), 'press');
      yield* TestHost.settle;
      expect(play.root.get(labelled('Page 2')).props?.['accessibilityState']).toMatchObject({
        selected: true,
      });

      yield* play.fire(labelled('Page 3'), 'press');
      yield* TestHost.settle;
      expect(play.root.get(labelled('Page 3')).props?.['accessibilityState']).toMatchObject({
        selected: true,
      });
      expect(play.root.get(labelled('Next page')).props?.['accessibilityState']).toMatchObject({
        disabled: true,
      });

      yield* play.fire(labelled('Previous page'), 'press');
      yield* TestHost.settle;
      expect(play.root.get(labelled('Page 2')).props?.['accessibilityState']).toMatchObject({
        selected: true,
      });
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<void, unknown, never>,
  );
});

test('native ix-wizard-steps advances, jumps to reached steps, completes, and steps back', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(WizardRoot, {});
      yield* play.expect(Locator.text('Create your account with a work email.')).toExist();
      expect(play.root.all(labelledButton('Back'))).toHaveLength(0);
      expect(
        play.root.get(labelledButton('Step 1 of 4: Account')).props?.['accessibilityState'],
      ).toMatchObject({
        selected: true,
      });

      yield* play.fire(labelledButton('Next'), 'press');
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Add your name and a photo.')).toExist();
      expect(
        play.root.get(labelledButton('Step 2 of 4: Profile')).props?.['accessibilityState'],
      ).toMatchObject({
        selected: true,
      });

      yield* play.fire(labelledButton('Next'), 'press');
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Invite the people you work with.')).toExist();

      yield* play.fire(labelledButton('Step 1 of 4: Account'), 'press');
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Create your account with a work email.')).toExist();

      yield* play.fire(labelledButton('Step 3 of 4: Team'), 'press');
      yield* TestHost.settle;
      yield* play.fire(labelledButton('Next'), 'press');
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Review everything and finish.')).toExist();

      yield* play.fire(labelledButton('Finish'), 'press');
      yield* TestHost.settle;
      yield* play.expect(Locator.text('All set')).toExist();
      expect(play.root.all(labelledButton('Finish'))).toHaveLength(0);

      yield* play.fire(labelledButton('Back'), 'press');
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Invite the people you work with.')).toExist();
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<void, unknown, never>,
  );
});
