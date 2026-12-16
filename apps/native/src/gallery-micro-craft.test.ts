import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryMicroCraft } from '@/src/gallery-micro-craft';

const route = (name: 'github-stars' | 'holo-sticker' | 'scroll-fade-list' | 'slide-to-unlock') => {
  const Inner = Native.component({
    name: `NativeGalleryMicroCraftInner-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryMicroCraft(h)[name]() });
  return Native.component({
    name: `NativeGalleryMicroCraftRoot-${name}`,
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

const gesture = (dx: number, dy = 0) => ({
  x0: 0,
  y0: 0,
  moveX: dx,
  moveY: dy,
  dx,
  dy,
  vx: 0,
  vy: 0,
  numberActiveTouches: 1,
});
const field = (value: unknown, key: string) =>
  typeof value === 'object' && value !== null && key in value
    ? Object.entries(value).find(([name]) => name === key)?.[1]
    : undefined;
const scrollPayload = (y: number) => ({
  x: 0,
  y,
  contentWidth: 344,
  contentHeight: 800,
  width: 344,
  height: 256,
});

test('native github stars toggles the star and moves the count by one', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('github-stars'), {});
      yield* TestHost.settle;
      const button = labelled('Star acme/design-system on GitHub');
      const selected = () => field(play.root.get(button).props?.['accessibilityState'], 'selected');
      const status = () => field(play.root.get(button).props?.['accessibilityValue'], 'text');
      expect(selected()).toBe(false);
      expect(status()).toBe('82,400 stars, not starred');
      expect(play.root.text()).toContain('82k');
      yield* play.fire(button, 'press');
      expect(selected()).toBe(true);
      expect(status()).toBe('82,401 stars, starred');
      expect(play.root.text()).toContain('Starred');
      yield* play.fire(button, 'press');
      expect(selected()).toBe(false);
      expect(status()).toBe('82,400 stars, not starred');
    }),
  ));

test('native holo sticker tilts with the finger and lies flat again when it lifts', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('holo-sticker'), {});
      yield* TestHost.settle;
      const stage = labelled('Company mark as a holographic foil sticker');
      expect(play.root.get(stage).props?.['accessibilityRole']).toBe('image');
      const tilt = () =>
        field(
          play.root.get(withProp('sticker', 'importantForAccessibility', 'no-hide-descendants'))
            .props?.['transform'] ?? [],
          '2',
        );
      expect(tilt()).toEqual({ rotateY: '0deg' });
      yield* play.fire(stage, 'pan', gesture(64, -64));
      expect(tilt()).toEqual({ rotateY: '16deg' });
      yield* play.fire(stage, 'panEnd', gesture(64, -64));
      expect(tilt()).toEqual({ rotateY: '0deg' });
    }),
  ));

test('native scroll fade list thickens the top fade as it scrolls and drops the bottom one at the end', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('scroll-fade-list'), {});
      yield* TestHost.settle;
      const scroller = labelled('Countries');
      expect(play.root.get(scroller).props?.['accessibilityRole']).toBe('list');
      const height = (edge: 'top' | 'bottom') =>
        play.root.get(
          Locator.make(`${edge} fade`, (root) =>
            Locator.elements(root).filter(
              (node) => node.props?.['pointerEvents'] === 'none' && node.props?.[edge] === 0,
            ),
          ),
        ).props?.['height'];
      expect(height('top')).toBe(0);
      expect(height('bottom')).toBe(76);
      yield* play.fire(scroller, 'scroll', scrollPayload(40));
      expect(height('top')).toBe(40);
      expect(height('bottom')).toBe(76);
      yield* play.fire(scroller, 'scroll', scrollPayload(544));
      expect(height('top')).toBe(76);
      expect(height('bottom')).toBe(0);
    }),
  ));

test('native slide to unlock follows a drag, springs back below halfway and unlocks past it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('slide-to-unlock'), {});
      yield* TestHost.settle;
      const track = Locator.make('track', (root) =>
        Locator.elements(root).filter(
          (node) => node.props?.['position'] === 'relative' && node.props?.['height'] === 40,
        ),
      );
      yield* play.fire(track, 'layout', { layout: { x: 0, y: 0, width: 256, height: 40 } });
      const handle = labelled('Slide to unlock');
      const now = () => field(play.root.get(handle).props?.['accessibilityValue'], 'now');
      const left = () => play.root.get(handle).props?.['left'];
      expect(now()).toBe(0);
      yield* play.fire(handle, 'panStart', gesture(0));
      yield* play.fire(handle, 'pan', gesture(60));
      expect(left()).toBe(60);
      yield* play.fire(handle, 'panEnd', gesture(60));
      expect(now()).toBe(0);
      expect(left()).toBe(0);
      yield* play.fire(handle, 'panStart', gesture(0));
      yield* play.fire(handle, 'pan', gesture(150));
      yield* play.fire(handle, 'panEnd', gesture(150));
      expect(now()).toBe(100);
      expect(left()).toBe(200);
      expect(field(play.root.get(handle).props?.['accessibilityValue'], 'text')).toBe('Unlocked');
      yield* play.fire(labelled('Lock again'), 'press');
      expect(now()).toBe(0);
      expect(left()).toBe(0);
    }),
  ));

test('native slide to unlock moves by accessibility actions and resets once unlocked', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('slide-to-unlock'), {});
      yield* TestHost.settle;
      const handle = labelled('Slide to unlock');
      const now = () => field(play.root.get(handle).props?.['accessibilityValue'], 'now');
      yield* play.fire(handle, 'accessibilityAction', { actionName: 'increment' });
      expect(now()).toBe(20);
      yield* play.fire(handle, 'accessibilityAction', { actionName: 'decrement' });
      expect(now()).toBe(0);
      yield* play.fire(handle, 'accessibilityAction', { actionName: 'activate' });
      expect(now()).toBe(100);
      yield* play.fire(handle, 'accessibilityAction', { actionName: 'activate' });
      expect(now()).toBe(0);
    }),
  ));
