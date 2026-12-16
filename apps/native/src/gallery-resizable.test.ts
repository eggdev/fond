import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { resizablePanelGroup } from '@repo/design-system/ui/native/resizable';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const Message = UiSchema.TaggedEnum({
  Laid: { layout: Schema.Array(Schema.Number) },
  Collapsed: {},
  Dragging: { dragging: Schema.Boolean },
});
const Inner = Native.component({
  name: 'NativeResizableInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Struct({
    layout: Schema.String,
    collapsed: Schema.Boolean,
    dragging: Schema.Boolean,
  }),
  message: Message,
}).make({
  init: () => ({ layout: '-', collapsed: false, dragging: false }),
  update: {
    Laid: ($, { layout }) => $.evolve({ layout: layout.map((n) => n.toFixed(1)).join(', ') }),
    Collapsed: ($) => $.evolve({ collapsed: true }),
    Dragging: ($, { dragging }) => $.evolve({ dragging }),
  },
  view: (h, model) =>
    h.view.children(
      resizablePanelGroup(h, {
        id: 'group',
        direction: 'horizontal',
        onLayout: (layout) => Message.Laid({ layout: [...layout] }),
        view: (g) => [
          g
            .panel({
              defaultSize: 30,
              minSize: 15,
              collapsible: true,
              collapsedSize: 4,
              onCollapse: () => Message.Collapsed(),
            })
            .children(h.text.children('Sidebar')),
          g.handle({
            label: 'Resize sidebar',
            withHandle: true,
            onDragging: (dragging) => Message.Dragging({ dragging }),
          }),
          g.panel({ defaultSize: 70 }).children(h.text.children('Content')),
        ],
      }),
      h.text.children(`Layout ${model.layout}`),
      h.text.children(model.collapsed ? 'Collapsed' : 'Open'),
      h.text.children(model.dragging ? 'Dragging' : 'Idle'),
    ),
});
const Root = Native.component({
  name: 'NativeResizableTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const byProp = (name: string, key: string, value: unknown) =>
  Locator.make(name, (root) => Locator.elements(root).filter((n) => n.props?.[key] === value));
const handle = byProp('handle', 'accessibilityLabel', 'Resize sidebar');
const group = byProp('group', 'nativeID', 'group');
const layers = Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'));
const gesture = (dx: number) => ({ dx, dy: 0, vx: 0, vy: 0, x0: 0, y0: 0, moveX: dx, moveY: 0 });

test('native resizable lays out its default sizes and drags the handle through Pan events', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Layout 30.0, 70.0')).toExist();
      expect(play.root.get(handle).props?.['accessibilityValue']).toMatchObject({
        min: 15,
        max: 100,
        now: 30,
      });
      yield* play.fire(group, 'layout', { layout: { x: 0, y: 0, width: 400, height: 100 } });
      yield* play.fire(handle, 'panStart', gesture(0));
      yield* play.expect(Locator.text('Dragging')).toExist();
      // 40 points of a 400 point group is 10 percent.
      yield* play.fire(handle, 'pan', gesture(40));
      yield* play.expect(Locator.text('Layout 40.0, 60.0')).toExist();
      // Past halfway below the min size, the collapsible panel snaps closed.
      yield* play.fire(handle, 'pan', gesture(-110));
      yield* play.expect(Locator.text('Layout 4.0, 96.0')).toExist();
      yield* play.expect(Locator.text('Collapsed')).toExist();
      yield* play.fire(handle, 'panEnd', gesture(-110));
      yield* play.expect(Locator.text('Idle')).toExist();
    }).pipe(Effect.scoped, Effect.provide(layers)),
  );
});

test('native resizable steps the handle with the adjustable actions', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      expect(play.root.get(handle).props?.['accessibilityRole']).toBe('adjustable');
      yield* play.fire(handle, 'accessibilityAction', { actionName: 'increment' });
      yield* play.expect(Locator.text('Layout 40.0, 60.0')).toExist();
      yield* play.fire(handle, 'accessibilityAction', { actionName: 'decrement' });
      yield* play.fire(handle, 'accessibilityAction', { actionName: 'decrement' });
      yield* play.expect(Locator.text('Layout 20.0, 80.0')).toExist();
      // A keyboard step from the min size closes the collapsible panel in one go.
      yield* play.fire(handle, 'accessibilityAction', { actionName: 'decrement' });
      yield* play.fire(handle, 'accessibilityAction', { actionName: 'decrement' });
      yield* play.expect(Locator.text('Layout 4.0, 96.0')).toExist();
    }).pipe(Effect.scoped, Effect.provide(layers)),
  );
});
