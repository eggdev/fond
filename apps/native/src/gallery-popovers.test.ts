import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryPopovers } from '@/src/gallery-popovers';

type Route = 'popover' | 'hover-card' | 'tooltip';
const root = (route: Route) => {
  const Samples = Native.component({
    name: `Popovers${route}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryPopovers(h)[route](),
  });
  return Native.component({
    name: `Popovers${route}Root`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
  });
};

const labelled = (label: string) =>
  Locator.make(label, (node) =>
    Locator.elements(node).filter((el) => el.props?.['accessibilityLabel'] === label),
  );
const backdrop = Locator.make('backdrop', (node) =>
  Locator.elements(node).filter(
    (el) => el.props?.['accessible'] === false && el.props?.['focusable'] !== undefined,
  ),
);
const provide = Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')));
const run = (effect: Effect.Effect<void, unknown, never>) => Effect.runPromise(effect);

test('native popover opens as a modal on press and dismisses on a backdrop tap and on Back', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* Play.make(root('popover'), {});
      yield* TestHost.settle;
      const trigger = labelled('Open popover');
      expect(Locator.tag('modal').all(play.root.container)).toHaveLength(0);
      yield* play.fire(trigger, 'press');
      expect(Locator.tag('modal').all(play.root.container)).toHaveLength(1);
      yield* play.expect(Locator.text('Set the dimensions for the layer.')).toExist();
      expect(play.root.get(trigger).props?.['accessibilityState']).toMatchObject({
        expanded: true,
      });
      yield* play.fire(backdrop, 'press');
      expect(Locator.tag('modal').all(play.root.container)).toHaveLength(0);
      expect(play.root.get(trigger).props?.['accessibilityState']).toMatchObject({
        expanded: false,
      });
      yield* play.fire(trigger, 'press');
      yield* play.fire(Locator.tag('modal'), 'requestClose');
      expect(Locator.tag('modal').all(play.root.container)).toHaveLength(0);
    }).pipe(Effect.scoped, provide),
  );
});

test('native hover card and tooltip open on a long press and dismiss on a tap outside', async () => {
  for (const [route, trigger, text] of [
    ['hover-card', '@nextjs', 'Joined December 2021'],
    ['tooltip', 'Top', 'Add to library (top)'],
  ] as const) {
    await run(
      Effect.gen(function* () {
        const play = yield* Play.make(root(route), {});
        yield* TestHost.settle;
        const control = labelled(trigger);
        const pressed = yield* Effect.exit(play.fire(control, 'press'));
        expect(pressed._tag).toBe('Failure');
        expect(Locator.tag('modal').all(play.root.container)).toHaveLength(0);
        yield* play.fire(control, 'longPress');
        expect(Locator.tag('modal').all(play.root.container)).toHaveLength(1);
        yield* play.expect(Locator.text(text)).toExist();
        yield* play.fire(backdrop, 'press');
        expect(Locator.tag('modal').all(play.root.container)).toHaveLength(0);
        yield* play.fire(control, 'longPress');
        yield* play.fire(Locator.tag('modal'), 'requestClose');
        expect(Locator.tag('modal').all(play.root.container)).toHaveLength(0);
      }).pipe(Effect.scoped, provide),
    );
  }
});
