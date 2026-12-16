import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryItem } from '@/src/gallery-item';

const route = (name: 'item' | 'loading-state' | 'icon-toolbar') => {
  const Inner = Native.component({
    name: `NativeGalleryItemInner-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryItem(h)[name]() });
  return Native.component({
    name: `NativeGalleryItemRoot-${name}`,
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
const withProp = (name: string, key: string, value: unknown) =>
  Locator.make(name, (root) =>
    Locator.elements(root).filter((node) => node.props?.[key] === value),
  );

const labelled = (label: string) => withProp(label, 'accessibilityLabel', label);

test('native item draws dividers under three rows and disables the last', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('item'), {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Name, photo and contact details');
      const divided = Locator.make('divided item', (root) =>
        Locator.elements(root).filter((node) => node.props?.['borderBottomWidth'] === 1),
      );
      expect(play.root.all(divided)).toHaveLength(3);
      const disabled = Locator.make('disabled item', (root) =>
        Locator.elements(root).filter((node) => {
          const state = node.props?.['accessibilityState'];
          return (
            typeof state === 'object' &&
            state !== null &&
            'disabled' in state &&
            state.disabled === true
          );
        }),
      );
      expect(play.root.all(disabled)).toHaveLength(1);
    }),
  ));

test('native loading state mounts its three loaders when Start is pressed', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('loading-state'), {});
      const loaders = withProp('loader', 'accessibilityRole', 'progressbar');
      expect(play.root.all(loaders)).toHaveLength(0);
      yield* play.fire(withProp('Start', 'accessibilityLabel', 'Start'), 'press');
      yield* TestHost.settle;
      expect(play.root.all(loaders)).toHaveLength(3);
      expect(play.root.text()).toContain('Reading files');
      expect(play.root.text()).toMatch(/\d\.\ds/u);
    }),
  ));

test('native icon toolbar toggles marks together and moves one alignment at a time', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('icon-toolbar'), {});
      const checked = (label: string) => {
        const state = play.root.get(labelled(label)).props?.['accessibilityState'];
        return typeof state === 'object' && state !== null && 'checked' in state && state.checked;
      };
      yield* play.fire(labelled('Bold'), 'press');
      yield* play.fire(labelled('Italic'), 'press');
      expect(checked('Bold')).toBe(true);
      expect(checked('Italic')).toBe(true);
      expect(checked('Align left')).toBe(true);
      yield* play.fire(labelled('Justify'), 'press');
      expect(checked('Justify')).toBe(true);
      expect(checked('Align left')).toBe(false);
    }),
  ));
