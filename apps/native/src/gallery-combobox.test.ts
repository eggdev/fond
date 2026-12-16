import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { combobox as nativeCombobox } from '@repo/design-system/ui/native/combobox';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const options = [
  { value: 'next', label: 'Next.js' },
  { value: 'astro', label: 'Astro' },
];
const Inner = Native.component({
  name: 'NativeComboInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => nativeCombobox(h, { label: 'Framework', options }),
});
const Root = Native.component({
  name: 'NativeComboTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

test('native combobox opens as a modal and selects an option', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(
        Locator.make('combobox', (root) =>
          Locator.elements(root).filter((n) => n.props?.['accessibilityRole'] === 'combobox'),
        ),
        'press',
      );
      yield* play.fire(
        Locator.make('Astro', (root) =>
          Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === 'Astro'),
        ),
        'press',
      );
      yield* TestHost.settle;
      expect(Locator.textOf(play.root.get(Locator.text('Astro')))).toBe('Astro');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

const States = Native.component({
  name: 'NativeComboStates',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view.children(
      nativeCombobox(h, { key: 'starter', label: 'Starter', error: 'Choose a starter.', options }),
      nativeCombobox(h, {
        key: 'team',
        label: 'Team',
        defaultValue: 'next',
        disabled: true,
        options,
      }),
    ),
});
const named = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === label),
  );
const StatesRoot = Native.component({
  name: 'NativeComboStatesRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => States(h, {}) }),
});

test('native combobox draws its name, says what is wrong, and stays shut while disabled', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(StatesRoot, {});
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Starter')).toExist();
      yield* play.expect(Locator.text('Choose a starter.')).toExist();
      expect(play.root.get(named('Starter: Select…')).props?.['accessibilityHint']).toBe(
        'Choose a starter.',
      );
      const team = named('Team: Next.js');
      expect(play.root.get(team).props?.['accessibilityState']).toMatchObject({ disabled: true });
      // A disabled trigger has no press to handle, so the list never opens.
      const pressed = yield* Effect.exit(play.fire(team, 'press'));
      expect(pressed._tag).toBe('Failure');
      expect(Locator.all(play.root.container, named('Astro'))).toHaveLength(0);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
