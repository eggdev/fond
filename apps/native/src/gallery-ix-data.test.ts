import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryIxData } from '@/src/gallery-ix-data';

const route = (name: 'ix-filter-grid' | 'ix-sortable-table' | 'ix-tree-view') => {
  const Inner = Native.component({
    name: `NativeGalleryIxDataInner-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryIxData(h)[name]() });
  return Native.component({
    name: `NativeGalleryIxDataRoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

const run = <A>(
  body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost | TestDevice.TestDevice>,
) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

const withLabelMatch = (name: string, pattern: RegExp) =>
  Locator.make(name, (root) =>
    Locator.elements(root).filter((node) => {
      const label = node.props?.['accessibilityLabel'];
      return typeof label === 'string' && pattern.test(label);
    }),
  );

test('native ix-filter-grid filters items on pill press and shows empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-filter-grid'), {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Riverside lofts');
      expect(play.root.text()).toContain('Elm Street flats');

      yield* play.fire(withLabelMatch('Paused pill', /^Paused,/u), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Elm Street flats');
      expect(play.root.text()).not.toContain('Riverside lofts');

      yield* play.fire(withLabelMatch('Drafts pill', /^Drafts,/u), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Nothing matches this filter');
    }),
  ));

test('native ix-sortable-table sorts rows on header press and toggles follow mark', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-sortable-table'), {});
      yield* TestHost.settle;

      const unitsHeader = withLabelMatch('Units header', /^Units$/u);
      yield* play.fire(unitsHeader, 'press');
      yield* TestHost.settle;
      expect(play.root.all(withLabelMatch('Units ascending', /^Units, ascending$/u))).toHaveLength(
        1,
      );

      yield* play.fire(withLabelMatch('Units ascending', /^Units, ascending$/u), 'press');
      yield* TestHost.settle;
      expect(
        play.root.all(withLabelMatch('Units descending', /^Units, descending$/u)),
      ).toHaveLength(2);

      const followMaple = withLabelMatch('Follow Maple Court', /^Follow Maple Court$/u);
      yield* play.fire(followMaple, 'press');
      yield* TestHost.settle;
      const state = play.root.get(followMaple).props?.['accessibilityState'];
      expect(
        typeof state === 'object' && state !== null && 'checked' in state && state.checked,
      ).toBe(true);
    }),
  ));

test('native ix-tree-view toggles folders on touch press and selects leaves', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-tree-view'), {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('button.tsx');
      expect(play.root.text()).not.toContain('favicon.ico');

      yield* play.fire(withLabelMatch('public folder', /^public$/u), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('favicon.ico');

      yield* play.fire(withLabelMatch('button.tsx', /^button\.tsx$/u), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Selected: src/components/button');

      yield* play.fire(withLabelMatch('public folder', /^public$/u), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('favicon.ico');
    }),
  ));
