import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { gooeyDropdown } from '@repo/design-system/ui/native/gooey-dropdown';
import * as Theme from '@repo/design-system/ui/native/theme';
import { wheelPicker } from '@repo/design-system/ui/native/wheel-picker';
import { numberOptions } from '@repo/design-system/ui/wheel-picker-options';
import { Effect, Layer, Predicate, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryAdvancedPickers } from '@/src/gallery-advanced-pickers';

type Route = 'advanced-model-selector' | 'gooey-dropdown' | 'wheel-picker';

const rootOf = (name: string, inner: (h: never) => unknown) => {
  const Inner = Native.component({
    name: `NativeAdvancedPickersInner_${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => inner(h as never) as never,
  });
  return Native.component({
    name: `NativeAdvancedPickersRoot_${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

const route = (name: Route) => rootOf(name, (h) => galleryAdvancedPickers(h as never)[name]());

const Reported = () => {
  const Inner = Native.component({
    name: 'NativeAdvancedPickersReportedInner',
    reads: Theme.nativeThemeReads,
    model: Schema.Struct({ pass: Schema.String, time: Schema.String }),
    message: UiSchema.TaggedEnum({
      Pass: { value: Schema.String },
      Time: { text: Schema.String },
    }),
  }).make({
    init: () => ({ pass: 'none', time: 'none' }),
    update: {
      Pass: ($, { value }) => $.evolve({ pass: value }),
      Time: ($, { text }) => $.evolve({ time: text }),
    },
    view: (h, model) =>
      h.view.children(
        gooeyDropdown(h, {
          key: 'reported-pass',
          label: 'Pass',
          onValueChange: (value) => ({ _tag: 'Pass' as const, value }),
        }),
        wheelPicker(h, {
          key: 'reported-wheel',
          label: 'Time',
          columns: [
            {
              id: 'hour',
              label: 'Hour',
              options: numberOptions(1, 12),
              infinite: true,
              defaultValue: '09',
            },
          ],
          onValueChange: (values) => ({ _tag: 'Time' as const, text: `hour ${values['hour']}` }),
        }),
        h.text.children(`pass ${model.pass}`),
        h.text.children(`time ${model.time}`),
      ),
  });
  return Native.component({
    name: 'NativeAdvancedPickersReportedRoot',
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

const byLabel = (label: string) =>
  Locator.make(`label=${label}`, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

const selected = (column: string) =>
  Locator.make(`selected=${column}`, (root) =>
    Locator.elements(root).filter((node) => {
      const name = node.props?.['accessibilityLabel'];
      const state = node.props?.['accessibilityState'];
      return (
        typeof name === 'string' &&
        name.startsWith(`${column} `) &&
        Predicate.isObject(state) &&
        state['selected'] === true
      );
    }),
  );

const chipLabel = (model: string) => `Select model, current model ${model}`;

test('native advanced-model-selector searches, filters by category, picks a model and sends the prompt', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('advanced-model-selector'), {});
      yield* TestHost.settle;
      const chip = byLabel(chipLabel('Atlas Reasoning'));
      expect(play.root.get(chip).props?.['accessibilityState']).toEqual({ expanded: false });
      expect(play.root.text()).not.toContain('Search');

      yield* play.fire(chip, 'press');
      yield* TestHost.settle;
      expect(play.root.get(chip).props?.['accessibilityState']).toEqual({ expanded: true });
      expect(play.root.text()).toContain('Quill Fast');

      yield* play.fire(byLabel('Search models'), 'input', { value: 'quill' });
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Quill Fast');
      expect(play.root.text()).not.toContain('Fable Long Context');
      yield* play.fire(byLabel('Search models'), 'input', { value: 'zzz' });
      yield* TestHost.settle;
      expect(play.root.text()).toContain('No models match that search.');
      yield* play.fire(byLabel('Search models'), 'input', { value: '' });
      yield* TestHost.settle;

      yield* play.fire(byLabel('Long context'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Quill Fast');
      yield* play.fire(byLabel('All'), 'press');
      yield* TestHost.settle;

      yield* play.fire(byLabel('Reasoning high'), 'press');
      yield* TestHost.settle;
      expect(play.root.get(byLabel('Reasoning high')).props?.['accessibilityState']).toEqual({
        selected: true,
      });

      yield* play.fire(byLabel('Quill Fast, Northwind'), 'press');
      yield* TestHost.settle;
      const picked = byLabel(chipLabel('Quill Fast'));
      expect(play.root.get(picked).props?.['accessibilityState']).toEqual({ expanded: false });

      const send = byLabel('Send prompt');
      yield* play.fire(byLabel('Prompt'), 'input', { value: '' });
      yield* TestHost.settle;
      expect(play.root.get(send).props?.['accessibilityState']).toEqual({ disabled: true });
      yield* play.fire(byLabel('Prompt'), 'input', { value: 'Draft the lease summary' });
      yield* TestHost.settle;
      expect(play.root.get(send).props?.['accessibilityState']).toEqual({ disabled: false });
      yield* play.fire(send, 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Prompt sent');
    }),
  ));

test('native gooey-dropdown opens, picks an option, closes and reports the value', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('gooey-dropdown'), {});
      yield* TestHost.settle;
      const trigger = byLabel('Pass: Unlimited');
      expect(play.root.get(trigger).props?.['accessibilityState']).toEqual({ expanded: false });
      expect(play.root.text()).not.toContain('Drop-in');

      yield* play.fire(trigger, 'press');
      yield* TestHost.settle;
      expect(play.root.get(trigger).props?.['accessibilityState']).toEqual({ expanded: true });
      expect(play.root.get(byLabel('Unlimited')).props?.['accessibilityState']).toEqual({
        checked: true,
      });
      yield* play.fire(trigger, 'press');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Drop-in');

      yield* play.fire(trigger, 'press');
      yield* TestHost.settle;
      yield* play.fire(byLabel('Drop-in'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('30-day pass');
      expect(play.root.get(byLabel('Pass: Drop-in')).props?.['accessibilityState']).toEqual({
        expanded: false,
      });
    }),
  ));

test('native wheel-picker steps with buttons and rows, looping or stopping at the ends', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('wheel-picker'), {});
      yield* TestHost.settle;
      const label = (column: string) =>
        String(play.root.get(selected(column)).props?.['accessibilityLabel']);
      expect([label('Hour'), label('Minute'), label('AM or PM')]).toEqual([
        'Hour 09',
        'Minute 30',
        'AM or PM AM',
      ]);

      yield* play.fire(byLabel('Next Hour'), 'press');
      yield* TestHost.settle;
      expect(label('Hour')).toBe('Hour 10');
      yield* play.fire(byLabel('Previous Minute'), 'press');
      yield* TestHost.settle;
      expect(label('Minute')).toBe('Minute 29');
      yield* play.fire(byLabel('Previous AM or PM'), 'press');
      yield* TestHost.settle;
      expect(label('AM or PM')).toBe('AM or PM AM');
      yield* play.fire(byLabel('Next AM or PM'), 'press');
      yield* TestHost.settle;
      yield* play.fire(byLabel('Next AM or PM'), 'press');
      yield* TestHost.settle;
      expect(label('AM or PM')).toBe('AM or PM PM');

      yield* play.fire(byLabel('Hour 12'), 'press');
      yield* TestHost.settle;
      expect(label('Hour')).toBe('Hour 12');
    }),
  ));

test('native wheel-picker and gooey-dropdown report each change', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(Reported(), {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('pass none');
      yield* play.fire(byLabel('Pass: Unlimited'), 'press');
      yield* TestHost.settle;
      yield* play.fire(byLabel('30-day pass'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('pass 30-day');
      yield* play.fire(byLabel('Next Hour'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('time hour 10');
    }),
  ));
