import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { SidebarNavSample } from '@/src/gallery-sidebar-nav';

const Root = Native.component({
  name: 'SidebarNavRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => SidebarNavSample(h, {}) }),
});
const byLabel = (label: string) =>
  Locator.make(label, (node) =>
    Locator.elements(node).filter((el) => el.props?.['accessibilityLabel'] === label),
  );
const provide = Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios')));

test('native sidebar nav follows the parent, sends its action and shows the quick-add on the current item', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      const selected = (label: string) =>
        Locator.get(play.root.container, byLabel(label)).props?.['accessibilityState'];
      expect(selected('Agent tasks')).toMatchObject({ selected: true });
      yield* play.fire(byLabel('New task'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('5');
      yield* play.fire(byLabel('Suppliers'), 'press');
      yield* TestHost.settle;
      expect(selected('Suppliers')).toMatchObject({ selected: true });
      expect(Locator.all(play.root.container, byLabel('Add supplier'))).toHaveLength(1);
      // The quick-add is a sibling of the item's button, never inside it, and its press shows.
      const suppliers = Locator.get(play.root.container, byLabel('Suppliers'));
      expect(Locator.all(suppliers, byLabel('Add supplier'))).toHaveLength(0);
      yield* play.fire(byLabel('Add supplier'), 'press');
      yield* TestHost.settle;
      expect(Locator.textOf(Locator.get(play.root.container, byLabel('Suppliers')))).toContain(
        '13',
      );
      yield* play.fire(byLabel('Creamery Ops, Production workspace'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Gelato Lab');
    }).pipe(Effect.scoped, provide) as Effect.Effect<void, unknown, never>,
  );
});
