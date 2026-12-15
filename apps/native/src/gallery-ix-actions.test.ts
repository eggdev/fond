import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryIxActions } from '@/src/gallery-ix-actions';

const route = (name: 'ix-signature-pad' | 'ix-loading-button' | 'ix-like-burst') => {
  const Inner = Native.component({
    name: `NativeGalleryIxActionsInner-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryIxActions(h)[name]() });
  return Native.component({
    name: `NativeGalleryIxActionsRoot-${name}`,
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

const readA11yState = (node: { props?: globalThis.Record<string, unknown> | undefined }) => {
  const state = node.props?.['accessibilityState'];
  return typeof state === 'object' && state !== null
    ? (state as globalThis.Record<string, unknown>)
    : {};
};

test('native ix-signature-pad draws strokes, switches color/width, and supports undo/clear/save', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-signature-pad'), {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Sign here');
      expect(play.root.text()).toContain('Strokes: 0');

      yield* play.fire(labelled('Indigo ink'), 'press');
      expect(readA11yState(play.root.get(labelled('Indigo ink')))['selected']).toBe(true);

      yield* play.fire(labelled('Stroke width: Bold'), 'press');
      expect(readA11yState(play.root.get(labelled('Stroke width: Bold')))['selected']).toBe(true);

      const area = labelled('Signature pad');
      yield* play.fire(area, 'pointerDown', { offsetX: 16, offsetY: 32 });
      yield* play.fire(area, 'pointerMove', { offsetX: 110, offsetY: 64 });
      yield* play.fire(area, 'pointerUp');
      yield* TestHost.settle;

      expect(play.root.text()).toContain('Strokes: 1');
      expect(play.root.text()).not.toContain('Sign here');

      yield* play.fire(labelled('Save signature'), 'press');
      expect(play.root.all(labelled('Signature preview'))).toHaveLength(1);

      yield* play.fire(labelled('Undo'), 'press');
      expect(play.root.text()).toContain('Strokes: 0');

      yield* play.fire(labelled('Redo'), 'press');
      expect(play.root.text()).toContain('Strokes: 1');

      yield* play.fire(labelled('Clear signature'), 'press');
      expect(play.root.text()).toContain('Strokes: 0');
    }),
  ));

test('native ix-loading-button disables while loading and transitions through success and error', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-loading-button'), {});
      yield* TestHost.settle;

      yield* play.fire(labelled('Save changes'), 'press');
      const loadingState = readA11yState(play.root.get(labelled('Saving')));
      expect(loadingState['disabled']).toBe(true);
      expect(loadingState['busy']).toBe(true);

      yield* Effect.sleep(140);
      yield* TestHost.settle;
      expect(play.root.all(labelled('Saved'))).toHaveLength(1);
      expect(play.root.text()).toContain('Saved 1 · Errors 0');

      yield* play.fire(labelled('Publish'), 'press');
      yield* Effect.sleep(140);
      yield* TestHost.settle;
      expect(play.root.all(labelled('Try again'))).toHaveLength(1);
      expect(play.root.text()).toContain('Saved 1 · Errors 1');

      expect(readA11yState(play.root.get(labelled('Disabled')))['disabled']).toBe(true);
    }),
  ));

test('native ix-like-burst toggles heart, count, and respects disabled state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-like-burst'), {});
      yield* TestHost.settle;

      const plain = labelled('Like');
      expect(readA11yState(play.root.get(plain))['selected']).toBe(false);
      expect(play.root.text()).toContain('128');

      yield* play.fire(plain, 'press');
      expect(readA11yState(play.root.get(plain))['selected']).toBe(true);
      expect(play.root.text()).toContain('129');

      yield* play.fire(plain, 'press');
      expect(readA11yState(play.root.get(plain))['selected']).toBe(false);
      expect(play.root.text()).toContain('128');

      yield* play.fire(labelled('Like post'), 'press');
      expect(readA11yState(play.root.get(labelled('Like post')))['selected']).toBe(false);
      expect(play.root.text()).toContain('Toggles: 1');

      expect(readA11yState(play.root.get(labelled('Disabled like')))['disabled']).toBe(true);
    }),
  ));
