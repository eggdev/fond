import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { toaster } from '@repo/design-system/ui/native/toaster';
import * as SonnerStore from '@repo/design-system/ui/sonner-store';
import * as ToastStore from '@repo/design-system/ui/toast-store';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryToast } from '@/src/gallery-toast';

const Gallery = Native.component({
  name: 'NativeToastGallery',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({ init: () => null, update: {}, view: (h) => galleryToast(h).toast() });
const SonnerGallery = Native.component({
  name: 'NativeSonnerGallery',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({ init: () => null, update: {}, view: (h) => galleryToast(h).sonner() });
const ToastRoot = Native.component({
  name: 'NativeToastRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Gallery(h, {}) }),
});
const SonnerRoot = Native.component({
  name: 'NativeSonnerRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => SonnerGallery(h, {}) }),
});

const run = (body: Effect.Effect<void, unknown, unknown>) =>
  Effect.runPromise(
    body.pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'), TestClock.layer())),
    ) as Effect.Effect<void, unknown, never>,
  );

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );
const withProp = (name: string, key: string) =>
  Locator.make(name, (root) =>
    Locator.elements(root).filter((node) => node.props?.[key] !== undefined),
  );
const frame = withProp('toast', 'accessibilityLiveRegion');
const button = (label: string) => Locator.text(label);

const OPEN = 0;
const EXIT = 420;
const shift = (node: {
  readonly props?: Readonly<globalThis.Record<string, unknown>> | undefined;
}) => {
  const animation = node.props?.['animation'] as {
    transform: { value: ReadonlyArray<{ translateX?: number }> };
  };
  return animation.transform.value[0]?.translateX;
};
const gone = (play: {
  readonly root: { all: (locator: Locator.Locator) => ReadonlyArray<unknown> };
}) => play.root.all(frame).length === 0;

test('native toast demo buttons each raise their kind of toast', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(ToastRoot, {});
      yield* TestHost.settle;
      const shows = (text: string) => play.expect(Locator.text(text)).toExist();
      yield* play.fire(button('Show toast'), 'press');
      yield* shows('Scheduled: Catch up');
      yield* shows('Friday, February 10, 2023 at 5:57 PM');
      yield* play.fire(button('Destructive'), 'press');
      yield* shows('Uh oh! Something went wrong.');
      yield* play.fire(button('With action'), 'press');
      yield* shows('Undo available');
      yield* shows('Undo');
      yield* play.fire(button('Title only'), 'press');
      yield* shows('Title only');
      yield* play.fire(button('Rich content'), 'press');
      yield* shows('Build finished');
      yield* play.fire(button('Action view'), 'press');
      yield* shows('File shared');
      yield* shows('Open');
      yield* play.fire(button('Background'), 'press');
      yield* shows('Background toast');
      const frames = play.root.all(frame);
      expect(frames.length).toBe(3);
      expect(frames[0]?.props?.['accessibilityLiveRegion']).toBe('polite');
    }),
  );
});

test('native toast closes on its close button and leaves when its exit animation ends', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(ToastRoot, {});
      yield* TestHost.settle;
      yield* play.fire(button('Show toast'), 'press');
      expect(shift(play.root.get(frame))).toBe(OPEN);
      yield* play.fire(labelled('Close'), 'press');
      expect(shift(play.root.get(frame))).toBe(EXIT);
      yield* play.fire(frame, 'animationEnd', {});
      expect(gone(play)).toBe(true);
    }),
  );
});

test('native toast action runs its handler and closes the toast', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(ToastRoot, {});
      yield* TestHost.settle;
      let pressed = 0;
      ToastStore.toast({
        title: 'Saved',
        action: {
          altText: 'Undo it',
          label: 'Undo',
          onClick: () => {
            pressed += 1;
          },
        },
      });
      yield* TestHost.settle;
      yield* play.fire(labelled('Undo it'), 'press');
      expect(pressed).toBe(1);
      expect(shift(play.root.get(frame))).toBe(EXIT);
    }),
  );
});

test('native toast closes by itself on the Effect clock and waits while it is pressed', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(ToastRoot, {});
      yield* TestHost.settle;
      yield* play.fire(button('Show toast'), 'press');
      yield* TestClock.adjust('4900 millis');
      expect(shift(play.root.get(frame))).toBe(OPEN);
      yield* TestClock.adjust('200 millis');
      expect(shift(play.root.get(frame))).toBe(EXIT);
      yield* play.fire(frame, 'animationEnd', {});

      yield* play.fire(button('Title only'), 'press');
      yield* TestClock.adjust('3 seconds');
      yield* play.fire(frame, 'pressIn', {});
      yield* TestClock.adjust('30 seconds');
      expect(shift(play.root.get(frame))).toBe(OPEN);
      yield* play.fire(frame, 'pressOut', {});
      yield* TestClock.adjust('2100 millis');
      expect(shift(play.root.get(frame))).toBe(EXIT);
    }),
  );
});

test('native toast follows a swipe, closes past the threshold and settles when it is short', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(ToastRoot, {});
      yield* TestHost.settle;
      yield* play.fire(button('Show toast'), 'press');
      yield* play.fire(frame, 'pan', { dx: 20, dy: 0, vx: 0.1, vy: 0 });
      expect(shift(play.root.get(frame))).toBe(20);
      yield* play.fire(frame, 'panEnd', { dx: 20, dy: 0, vx: 0.1, vy: 0 });
      expect(shift(play.root.get(frame))).toBe(OPEN);
      yield* play.fire(frame, 'pan', { dx: 80, dy: 0, vx: 0.1, vy: 0 });
      yield* play.fire(frame, 'panCancel', { dx: 80, dy: 0, vx: 0, vy: 0 });
      expect(shift(play.root.get(frame))).toBe(OPEN);
      yield* play.fire(frame, 'pan', { dx: -60, dy: 0, vx: -0.1, vy: 0 });
      expect(shift(play.root.get(frame))).toBe(OPEN);
      yield* play.fire(frame, 'pan', { dx: 80, dy: 0, vx: 0.1, vy: 0 });
      yield* play.fire(frame, 'panEnd', { dx: 80, dy: 0, vx: 0.1, vy: 0 });
      expect(shift(play.root.get(frame))).toBe(EXIT);
    }),
  );
});

const card = withProp('sonner card', 'accessibilityLiveRegion');
const stacked = withProp('sonner toast', 'animation');
const measured = { layout: { x: 0, y: 0, width: 358, height: 60 } };
const exists = (play: { readonly root: { text: () => string } }, text: string) =>
  play.root.text().includes(text);

test('native sonner demo buttons each raise their kind of toast', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(SonnerRoot, {});
      yield* TestHost.settle;
      const shows = (text: string) => play.expect(Locator.text(text)).toExist();
      yield* play.fire(button('Default'), 'press');
      yield* shows('Event has been created');
      yield* play.fire(button('Success'), 'press');
      yield* shows('Saved');
      yield* shows('Your changes were saved.');
      yield* play.fire(button('Error'), 'press');
      yield* shows('Something went wrong');
      yield* play.fire(button('Info'), 'press');
      yield* shows('Heads up');
      yield* play.fire(button('Warning'), 'press');
      yield* shows('Careful');
      yield* play.fire(button('Loading'), 'press');
      yield* shows('Uploading');
      yield* play.fire(button('With action'), 'press');
      yield* shows('File deleted');
      yield* shows('Undo');
      yield* play.fire(button('Rich toast'), 'press');
      yield* play.fire(button('Element buttons'), 'press');
      yield* shows('Retry');
      yield* play.fire(button('Custom'), 'press');
      yield* shows('Dismiss custom');
      expect(exists(play, 'Italic description')).toBe(true);
    }),
  );
});

test('native sonner stacks toasts and a press on the front one expands the stack', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(SonnerRoot, {});
      yield* TestHost.settle;
      yield* play.fire(button('Pinned'), 'press');
      yield* play.fire(button('Info'), 'press');
      yield* play.fire(button('Warning'), 'press');
      expect(play.root.all(card).length).toBe(3);
      for (const index of [0, 1, 2]) {
        const nth = Locator.make('card', (root) => Locator.all(root, card).slice(index, index + 1));
        yield* play.fire(nth, 'layout', measured);
      }
      const offsets = () =>
        play.root.all(stacked).map((node) => JSON.stringify(node.props?.['animation']));
      const before = offsets();
      const front = Locator.make('front', (root) => Locator.all(root, card).slice(0, 1));
      yield* play.fire(front, 'press');
      expect(offsets()).not.toEqual(before);
      yield* play.fire(front, 'press');
      expect(offsets()).toEqual(before);
    }),
  );
});

test('native sonner closes on its close button, dismisses all and drops a closed toast', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(SonnerRoot, {});
      yield* TestHost.settle;
      yield* play.fire(button('With close'), 'press');
      yield* play.fire(labelled('Close toast'), 'press');
      yield* TestClock.adjust('1 second');
      expect(exists(play, 'With close')).toBe(true);
      expect(play.root.all(card).length).toBe(0);
      yield* play.fire(button('Pinned'), 'press');
      yield* play.fire(button('Info'), 'press');
      yield* play.fire(button('Dismiss all'), 'press');
      yield* TestClock.adjust('1 second');
      expect(play.root.all(card).length).toBe(0);
    }),
  );
});

test('native sonner toast closes by itself after four seconds on the Effect clock', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(SonnerRoot, {});
      yield* TestHost.settle;
      yield* play.fire(button('Default'), 'press');
      yield* play.fire(card, 'layout', measured);
      yield* TestClock.adjust('3900 millis');
      expect(play.root.all(card).length).toBe(1);
      yield* TestClock.adjust('600 millis');
      expect(play.root.all(card).length).toBe(0);
    }),
  );
});

test('native sonner action runs its handler and closes the toast', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(SonnerRoot, {});
      yield* TestHost.settle;
      let pressed = 0;
      SonnerStore.toast('File saved', {
        duration: 30_000,
        action: {
          label: 'Undo',
          onClick: () => {
            pressed += 1;
          },
        },
      });
      yield* TestHost.settle;
      yield* play.fire(card, 'layout', measured);
      yield* play.fire(labelled('Undo'), 'press');
      expect(pressed).toBe(1);
      yield* TestClock.adjust('1 second');
      expect(play.root.all(card).length).toBe(0);
    }),
  );
});

test('native sonner follows a swipe, dismisses it past the threshold and settles when it is short', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(SonnerRoot, {});
      yield* TestHost.settle;
      yield* play.fire(button('Pinned'), 'press');
      yield* play.fire(card, 'layout', measured);
      const x = () => JSON.stringify(play.root.get(stacked).props?.['animation']);
      const rest = x();
      yield* play.fire(card, 'panStart', { dx: 0, dy: 0, vx: 0, vy: 0 });
      yield* play.fire(card, 'pan', { dx: 20, dy: 0, vx: 0.01, vy: 0 });
      expect(x()).not.toEqual(rest);
      yield* play.fire(card, 'panEnd', { dx: 20, dy: 0, vx: 0.01, vy: 0 });
      expect(play.root.all(card).length).toBe(1);
      expect(x()).toEqual(rest);
      yield* play.fire(card, 'panStart', { dx: 0, dy: 0, vx: 0, vy: 0 });
      yield* play.fire(card, 'pan', { dx: 80, dy: 0, vx: 0.01, vy: 0 });
      yield* play.fire(card, 'panEnd', { dx: 80, dy: 0, vx: 0.01, vy: 0 });
      yield* TestClock.adjust('1 second');
      expect(play.root.all(card).length).toBe(0);
    }),
  );
});

test('native toast tones draw their icon, hidden from the screen reader, beside the text', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(ToastRoot, {});
      yield* TestHost.settle;
      yield* play.fire(button('Success'), 'press');
      yield* play.expect(Locator.text('Draft saved')).toExist();
      yield* play.fire(button('Error'), 'press');
      yield* play.expect(Locator.text('Preview not made')).toExist();
      const icons = Locator.elements(play.root.container).filter(
        (node) =>
          node.props?.['importantForAccessibility'] === 'no-hide-descendants' &&
          node.props?.['accessibilityElementsHidden'] === true,
      );
      expect(icons.length).toBeGreaterThanOrEqual(2);
    }),
  );
});

const DefaultToaster = Native.component({
  name: 'NativeDefaultToaster',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({ init: () => null, update: {}, view: (h) => h.view.children(toaster(h)) });
const DefaultRoot = Native.component({
  name: 'NativeDefaultToasterRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => DefaultToaster(h, {}) }),
});

test('native default Toaster keeps one toast: a second replaces the first', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(DefaultRoot, {});
      ToastStore.toast({ title: 'First toast' });
      yield* TestHost.settle;
      ToastStore.toast({ title: 'Second toast' });
      yield* TestHost.settle;
      expect(Locator.all(play.root.container, frame)).toHaveLength(1);
      expect(Locator.all(play.root.container, Locator.text('Second toast'))).toHaveLength(1);
    }),
  ));
