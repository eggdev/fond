import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { button } from '@repo/design-system/ui/native/button';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { Plus } from 'lucide';
import { expect, test } from 'vitest';

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

const Row = Native.component({
  name: 'NativeButtonNameRow',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view.children(
      button(h, { label: 'Install', accessibleName: 'Install Linear' }),
      button(h, { label: 'Install', accessibleName: 'Install Figma' }),
      button(h, { label: 'Open' }),
      button(h, { label: 'Add', icon: Plus, variant: 'outline' }),
      button(h, { label: 'Saving', icon: Plus, loading: true }),
    ),
});
const Root = Native.component({
  name: 'NativeButtonNameTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Row(h, {}) }),
});

test('repeated native buttons speak their own name, and a plain button speaks its label', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      for (const name of ['Install Linear', 'Install Figma', 'Open']) {
        expect(play.root.get(labelled(name)).props?.['accessibilityRole']).toBe('button');
      }
      expect(play.root.all(labelled('Install'))).toHaveLength(0);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<void, unknown, never>,
  );
});

test('a native button draws its icon in the label color, and a spinner takes its place while loading', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      const add = play.root.get(labelled('Add'));
      const [icon, label] = add.children ?? [];
      const iconProps = icon?.props;
      const labelColor = label?.props?.['color'];
      expect(iconProps?.['bbWidth']).toBe(16);
      expect(iconProps?.['accessibilityElementsHidden']).toBe(true);
      const path = icon?.children?.[0];
      const stroke = path?.props?.['stroke'];
      expect(stroke).toBeDefined();
      expect(stroke).toBe(labelColor);
      const saving = play.root.get(labelled('Saving'));
      expect(saving.children).toHaveLength(2);
      const spinner = saving.children?.[0];
      expect(spinner?.props?.['bbWidth']).toBeUndefined();
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<void, unknown, never>,
  );
});
