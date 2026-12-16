import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as NativeDrawer from '@repo/design-system/ui/native/drawer';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryDrawer } from '@/src/gallery-drawer';

const Samples = Native.component({
  name: 'DrawerSamples',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryDrawer(h).drawer(),
});
const Root = Native.component({
  name: 'DrawerRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
});

const named = (name: string) =>
  Locator.make(name, (root) =>
    Locator.elements(root).filter((el) => el.props?.['accessibilityLabel'] === name),
  );

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

test('native drawer opens and dismisses with its close control', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});

      yield* TestHost.settle;
      yield* play.fire(labelled('Open Drawer'), 'press');
      yield* play.expect(Locator.text('Move Goal')).toExist();
      expect(play.root.get(Locator.text('Move Goal')).props).toMatchObject({ textAlign: 'left' });
      yield* play.fire(labelled('Cancel'), 'press');
      yield* TestHost.settle;
      expect(() => play.root.get(Locator.text('Move Goal'))).toThrow();
      expect(play.root.get(labelled('Open Drawer')).props?.['accessibilityState']).toMatchObject({
        expanded: false,
      });
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native drawer follows a drag and settles to the controlled snap', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});

      const panel = Locator.make('drawer panel', (root) =>
        Locator.elements(root).filter(
          (el) => typeof el.props?.['accessibilityLabelledBy'] === 'string',
        ),
      );
      const viewport = Locator.make('modal viewport', (root) =>
        Locator.elements(root).filter(
          (el) => el.tag === 'view' && el.props?.['pointerEvents'] === 'box-none',
        ),
      );
      yield* TestHost.settle;
      yield* play.fire(named('Open snap points'), 'press');
      yield* play.fire(viewport, 'layout', { layout: { x: 0, y: 0, width: 400, height: 800 } });
      yield* play.fire(panel, 'layout', { layout: { x: 0, y: 0, width: 400, height: 776 } });
      const handle = named('Drawer handle');
      expect(play.root.get(handle).props).toMatchObject({ width: 44, height: 44 });
      const translation = () => play.root.get(panel).props;
      expect(translation()).toMatchObject({ transform: [{ translateY: 600 }] });
      yield* play.fire(handle, 'pan', { dx: 0, dy: -125, vx: 0, vy: -0.5 });
      expect(translation()).toMatchObject({ transform: [{ translateY: 475 }] });
      yield* play.fire(handle, 'panEnd', { dx: 0, dy: -125, vx: 0, vy: -0.5 });
      yield* play.expect(Locator.text('Snap: 0.6')).toExist();
      expect(translation()).toMatchObject({ transform: [{ translateY: 320 }] });
      yield* play.fire(handle, 'pan', { dx: 0, dy: 30, vx: 0, vy: 0.2 });
      yield* play.fire(handle, 'panCancel', { dx: 0, dy: 30, vx: 0, vy: 0 });
      expect(translation()).toMatchObject({ transform: [{ translateY: 320 }] });
      yield* play.fire(Locator.tag('modal'), 'requestClose');
      expect(Locator.tag('modal').all(play.root.container)).toHaveLength(0);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('android'))),
    ),
  );
});

const LockedSample = Native.component({
  name: 'LockedDrawerSample',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    NativeDrawer.drawer(h, {
      key: 'locked',
      dismissible: false,
      defaultOpen: true,
      view: (d) =>
        h.view.children(
          d
            .content()
            ?.children(
              d.title().children('Locked'),
              d.close(h.view.prop('accessibilityLabel', 'Close locked')),
            ),
        ),
    }),
});
const LockedRoot = Native.component({
  name: 'LockedDrawerRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => LockedSample(h, {}) }),
});
test('a locked drawer refuses Back, close presses and swipe dismissal', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(LockedRoot, {});
      yield* play.fire(Locator.tag('modal'), 'requestClose');
      const close = Locator.make('close locked', (root) =>
        Locator.elements(root).filter((el) => el.props?.['accessibilityLabel'] === 'Close locked'),
      );
      yield* play.fire(close, 'press');
      const panel = Locator.make('drawer panel', (root) =>
        Locator.elements(root).filter(
          (el) => typeof el.props?.['accessibilityLabelledBy'] === 'string',
        ),
      );
      yield* play.fire(panel, 'panEnd', { dx: 0, dy: 500, vy: 3, vx: 0 });
      expect(Locator.textOf(play.root.get(Locator.text('Locked')))).toBe('Locked');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('android'))),
    ),
  );
});

test('a closed native snap drawer reopens at its first snap point', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      yield* play.fire(labelled('Open snap points'), 'press');
      yield* play.fire(labelled('Half'), 'press');
      yield* play.expect(Locator.text('Snap: 0.6')).toExist();
      yield* play.fire(labelled('Close'), 'press');
      yield* TestHost.settle;
      yield* play.fire(labelled('Open snap points'), 'press');
      expect(Locator.textOf(play.root.get(Locator.text('Snap: '))).trim()).toBe('Snap: 200px');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
