import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryPagination } from '@/src/gallery-pagination';
import { gallerySelect } from '@/src/gallery-select';

const Samples = Native.component({
  name: 'WholeControls',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => h.view.children(galleryPagination(h).pagination(), gallerySelect(h).select()),
});
const Root = Native.component({
  name: 'WholeControlsRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
});

const byLabel = (label: string) =>
  Locator.make(label, (node) =>
    Locator.elements(node).filter((el) => el.props?.['accessibilityLabel'] === label),
  );
const provide = Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')));

test('native whole pagination keeps its page inside and marks the current one', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      const page = (label: string) =>
        Locator.all(play.root.container, byLabel(label)).map(
          (node) => node.props?.['accessibilityState'],
        );
      expect(page('Page 12')).toEqual([{ selected: true, disabled: false }]);
      // A 36pt cell reaches the 44pt touch size through its slop.
      expect(
        Locator.all(play.root.container, byLabel('Page 12')).map((node) => node.props?.['hitSlop']),
      ).toEqual([{ top: 4, bottom: 4, left: 4, right: 4 }]);
      expect(Locator.all(play.root.container, byLabel('Results pages'))).toHaveLength(1);
      yield* play.fire(byLabel('Page 24'), 'press');
      yield* TestHost.settle;
      expect(page('Page 24')).toEqual([{ selected: true, disabled: false }]);
      const next = Locator.all(play.root.container, byLabel('Go to next page')).map(
        (node) => node.props?.['accessibilityState'],
      );
      expect(next.some((state) => (state as { disabled?: boolean })?.disabled === true)).toBe(true);
    }).pipe(Effect.scoped, provide) as Effect.Effect<void, unknown, never>,
  );
});

test('native whole select shows the default choice, its hints and an empty row', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Team');
      yield* play.fire(byLabel('Plan'), 'press');
      yield* TestHost.settle;
      expect(Locator.all(play.root.container, byLabel('Team, $12 a seat'))).toHaveLength(1);
      yield* play.fire(byLabel('Starter, Free'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Starter');
      yield* play.fire(byLabel('Workspace'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('No workspaces yet');
    }).pipe(Effect.scoped, provide) as Effect.Effect<void, unknown, never>,
  );
});
