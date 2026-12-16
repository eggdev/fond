import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryIxProgress } from '@/src/gallery-ix-progress';

type DemoName = 'ix-progress-bar' | 'ix-reading-progress' | 'ix-task-steps' | 'ix-value-flash';

const route = (name: DemoName) => {
  const Inner = Native.component({
    name: `NativeGalleryIxProgressInner-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryIxProgress(h)[name]() });
  return Native.component({
    name: `NativeGalleryIxProgressRoot-${name}`,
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

test('native ix-progress-bar exposes progressbar semantics and switches to indeterminate', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-progress-bar'), {});
      const bars = () => play.root.all(withProp('progressbar', 'accessibilityRole', 'progressbar'));
      expect(bars()).toHaveLength(2);
      expect(bars()[0]?.props?.['accessibilityValue']).toEqual({ min: 0, max: 100, now: 25 });
      expect(bars()[1]?.props?.['accessibilityValue']).toEqual({ min: 0, max: 100, now: 60 });

      yield* play.fire(labelled('65%'), 'press');
      expect(bars()[0]?.props?.['accessibilityValue']).toEqual({ min: 0, max: 100, now: 65 });

      yield* play.fire(labelled('Indeterminate'), 'press');
      expect(bars()[0]?.props?.['accessibilityValue']).toEqual({ min: 0, max: 100 });
      expect(bars()[0]?.props?.['accessibilityState']).toEqual({ busy: true });
    }),
  ));

test('native ix-reading-progress updates step readout and shows completion label', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-reading-progress'), {});
      const bar = () => play.root.get(labelled('Reading progress'));
      expect(bar().props?.['accessibilityRole']).toBe('progressbar');
      expect(play.root.text()).toContain('2 min left');

      yield* play.fire(labelled('Halfway'), 'press');
      expect(bar().props?.['accessibilityValue']).toEqual({
        min: 0,
        max: 24,
        now: 12,
        text: '50% read, 1 min left',
      });

      yield* play.fire(labelled('Finish'), 'press');
      expect(play.root.text()).toContain('End · 2 min');
    }),
  ));

test('native ix-task-steps toggles step completion and supports fail and reset', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-task-steps'), {});
      const isChecked = (label: string) => {
        const state = play.root.get(labelled(label)).props?.['accessibilityState'];
        return typeof state === 'object' && state !== null && 'checked' in state && state.checked;
      };
      expect(isChecked('Fetch the repository')).toBe(true);
      expect(isChecked('Install dependencies')).toBe(false);

      yield* play.fire(labelled('Install dependencies'), 'press');
      expect(isChecked('Install dependencies')).toBe(true);

      yield* play.fire(labelled('Reset'), 'press');
      expect(isChecked('Fetch the repository')).toBe(false);
    }),
  ));

test('native ix-value-flash flashes up and down on value changes', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-value-flash'), {});
      const flash = () =>
        play.root.get(withProp('live readout', 'accessibilityLiveRegion', 'polite'));
      expect(play.root.text()).toContain('1,284');
      expect(flash().props?.['accessibilityValue']).toEqual({ text: 'idle' });

      yield* play.fire(labelled('+35'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('1,319');
      expect(flash().props?.['accessibilityValue']).toEqual({ text: 'up' });

      yield* play.fire(labelled('-331'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('988');
      expect(flash().props?.['accessibilityValue']).toEqual({ text: 'down' });
    }),
  ));
