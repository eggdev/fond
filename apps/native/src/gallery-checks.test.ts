import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { checkboxGroup } from '@repo/design-system/ui/native/checkbox-group';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryChecks } from '@/src/gallery-checks';
import { galleryChoiceGroups } from '@/src/gallery-choice-groups';

const Samples = Native.component({
  name: 'CheckSamples',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => {
    const controls = galleryChecks(h);
    const choices = galleryChoiceGroups(h);
    return h.view.children(
      controls.checkbox(),
      controls.switch(),
      controls['checkbox-group'](),
      choices['radio-group'](),
      choices['toggle-group'](),
    );
  },
});
const Root = Native.component({
  name: 'CheckSamplesRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
});
const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );
test('native check states, select-all, grouped selection, and switch changes', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      const state = (label: string) => play.root.get(labelled(label)).props?.['accessibilityState'];
      expect(state('Indeterminate')).toMatchObject({ checked: 'mixed' });
      yield* play.fire(labelled('Indeterminate'), 'press');
      expect(state('Indeterminate')).toMatchObject({ checked: true });
      yield* play.fire(labelled('Child A'), 'press');
      yield* TestHost.settle;
      expect(state('Select all')).toMatchObject({ checked: 'mixed' });
      yield* play.fire(labelled('Select all'), 'press');
      yield* TestHost.settle;
      expect(state('Child B')).toMatchObject({ checked: true });
      yield* play.fire(labelled('Airplane mode'), 'change', { checked: true });
      expect(play.root.get(labelled('Airplane mode')).props?.['value']).toBe(true);
      yield* play.fire(labelled('Banana'), 'press');
      yield* play.expect(Locator.text('Selected: cherry')).toExist();
      expect(state('Durian')).toMatchObject({ disabled: true });
      // A group draws its title and reads it as its name.
      expect(play.root.get(labelled('Fruit')).props?.['accessibilityRole']).toBe('list');
      yield* play.expect(Locator.text('Fruit')).toExist();
      // The title is a header a screen reader reaches in reading order.
      const titles = Locator.elements(play.root.container).filter(
        (node) =>
          node.props?.['accessibilityRole'] === 'header' && Locator.textOf(node) === 'Fruit',
      );
      expect(titles).toHaveLength(1);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native radio and toggle groups preserve single, multiple, disabled and controlled selections', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      const state = (label: string) => play.root.get(labelled(label)).props?.['accessibilityState'];
      expect(state('Comfortable')).toMatchObject({ checked: true });
      expect(play.root.get(labelled('Density')).props?.['accessibilityRole']).toBe('radiogroup');
      yield* play.expect(Locator.text('Density')).toExist();
      expect(state('Compact (disabled)')).toMatchObject({ disabled: true });
      yield* play.fire(labelled('Spacious'), 'press');
      expect(state('Comfortable')).toMatchObject({ checked: false });
      expect(state('Spacious')).toMatchObject({ checked: true });
      yield* play.fire(labelled('Team'), 'press');
      yield* play.expect(Locator.text('Plan: team')).toExist();
      yield* play.fire(labelled('Center'), 'press');
      expect(state('Center')).toMatchObject({ checked: false });
      yield* play.fire(labelled('Italic'), 'press');
      expect(state('Bold')).toMatchObject({ checked: true });
      expect(state('Italic')).toMatchObject({ checked: true });
      expect(state('Underline')).toMatchObject({ disabled: true });
      yield* play.fire(labelled('Month'), 'press');
      yield* play.expect(Locator.text('Range: month')).toExist();
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

const Both = Native.component({
  name: 'ChoiceNameTest',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    checkboxGroup(h, {
      key: 'days',
      label: 'Days',
      attrs: { 'aria-label': 'Weekdays' },
      value: [],
      onValueChange: () => {},
      options: [{ value: 'mon', label: 'Mon' }],
    }),
});
const BothRoot = Native.component({
  name: 'ChoiceNameRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Both(h, {}) }),
});

test('a native group with a title and an aria-label takes the title as its name, as web does', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(BothRoot, {});
      yield* TestHost.settle;
      expect(Locator.all(play.root.container, labelled('Days'))).toHaveLength(1);
      expect(Locator.all(play.root.container, labelled('Weekdays'))).toHaveLength(0);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
