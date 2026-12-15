import { expect, test } from 'bun:test';

import { gooeyDropdown } from '@repo/design-system/ui/web/gooey-dropdown';
import { wheelPicker } from '@repo/design-system/ui/web/wheel-picker';
import { numberOptions } from '@repo/design-system/ui/wheel-picker-options';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryAdvancedPickers } from '@/src/gallery-advanced-pickers';

type Route = 'advanced-model-selector' | 'gooey-dropdown' | 'wheel-picker';

const demo = (route: Route) =>
  Html.component({
    name: `AdvancedPickersWeb_${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryAdvancedPickers(h)[route](),
  });

const Reported = Html.component({
  name: 'AdvancedPickersWeb_reported',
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
    h.div.children(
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
      h.p.children(`pass ${model.pass}`),
      h.p.children(`time ${model.time}`),
    ),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const chipName = (model: string) => `Select model, current model ${model}`;

test('web advanced-model-selector searches, filters by category, picks a model and sends the prompt', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('advanced-model-selector'), {});
      const chip = HtmlLocator.role('button', { name: chipName('Atlas Reasoning') });
      const search = HtmlLocator.role('combobox', { name: 'Search models' });
      const listbox = HtmlLocator.role('listbox', { name: 'Models' });

      expect(play.root.get(chip).attrs?.['aria-expanded']).toBe('false');
      expect(() => play.root.get(listbox)).toThrow();

      yield* play.click(chip);
      expect(play.root.get(chip).attrs?.['aria-expanded']).toBe('true');
      expect(play.root.all(HtmlLocator.role('option'))).toHaveLength(3);

      yield* play.fire(search, 'input', { value: 'quill' });
      expect(play.root.all(HtmlLocator.role('option'))).toHaveLength(1);
      yield* play.fire(search, 'input', { value: 'zzz' });
      expect(play.root.text()).toContain('No models match that search.');
      yield* play.fire(search, 'input', { value: '' });

      yield* play.click(HtmlLocator.role('button', { name: 'Long context' }));
      expect(play.root.all(HtmlLocator.role('option'))).toHaveLength(1);
      yield* play.click(HtmlLocator.role('button', { name: 'All' }));
      expect(play.root.all(HtmlLocator.role('option'))).toHaveLength(3);

      yield* play.fire(search, 'keydown', { key: 'ArrowDown' });
      yield* play.fire(search, 'keydown', { key: 'ArrowDown' });
      expect(play.root.get(search).attrs?.['aria-activedescendant']).toContain(
        'fable-long-context',
      );
      expect(play.root.text()).toContain('1M tokens');
      yield* play.fire(search, 'keydown', { key: 'Enter' });
      expect(() => play.root.get(listbox)).toThrow();
      const picked = HtmlLocator.role('button', { name: chipName('Fable Long Context') });
      expect(play.root.get(picked).attrs?.['aria-expanded']).toBe('false');

      yield* play.click(picked);
      yield* play.click(HtmlLocator.role('option', { name: 'Quill Fast, Northwind' }));
      expect(
        play.root.get(HtmlLocator.role('button', { name: chipName('Quill Fast') })),
      ).toBeDefined();

      const send = HtmlLocator.role('button', { name: 'Send prompt' });
      const prompt = HtmlLocator.role('textbox', { name: 'Prompt' });
      expect(play.root.get(send).attrs?.['disabled']).toBeUndefined();
      yield* play.fire(prompt, 'input', { value: '' });
      expect(play.root.get(send).attrs?.['disabled']).toBe('');
      yield* play.fire(prompt, 'input', { value: 'Draft the lease summary' });
      yield* play.click(send);
      expect(play.root.all(HtmlLocator.role('status'))).toHaveLength(1);
      expect(play.root.text()).toContain('Prompt sent');
    }),
  ));

test('web advanced-model-selector closes on Escape and keeps a changed setting', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('advanced-model-selector'), {});
      const chip = HtmlLocator.role('button', { name: chipName('Atlas Reasoning') });
      yield* play.click(chip);
      const high = HtmlLocator.role('radio', { name: 'Reasoning high' });
      yield* play.fire(high, 'change', {});
      expect(play.root.get(high).props?.['checked']).toBe(true);
      expect(
        play.root.get(HtmlLocator.role('meter', { name: 'Speed: 7 out of 10' })).attrs?.[
          'aria-valuenow'
        ],
      ).toBe('7');

      yield* play.keydown(HtmlLocator.role('group', { name: 'Model picker' }), 'Escape');
      expect(play.root.get(chip).attrs?.['aria-expanded']).toBe('false');

      yield* play.click(chip);
      expect(
        play.root.get(HtmlLocator.role('radio', { name: 'Reasoning high' })).props?.['checked'],
      ).toBe(true);
    }),
  ));

test('web gooey-dropdown opens, walks the menu with the keyboard, picks and dismisses on Escape', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('gooey-dropdown'), {});
      const trigger = HtmlLocator.role('button', { name: 'Pass: Unlimited' });
      expect(play.root.get(trigger).attrs?.['aria-expanded']).toBe('false');
      expect(() => play.root.get(HtmlLocator.role('menu'))).toThrow();

      yield* play.click(trigger);
      expect(play.root.get(trigger).attrs?.['aria-expanded']).toBe('true');
      const menu = HtmlLocator.role('menu', { name: 'Pass' });
      expect(play.root.all(HtmlLocator.role('menuitemradio'))).toHaveLength(4);
      expect(
        play.root.get(HtmlLocator.role('menuitemradio', { name: 'Unlimited' })).attrs?.[
          'aria-checked'
        ],
      ).toBe('true');

      yield* play.keydown(menu, 'Escape');
      expect(() => play.root.get(menu)).toThrow();
      expect(play.root.get(trigger).attrs?.['aria-expanded']).toBe('false');

      yield* play.fire(trigger, 'keydown', { key: 'ArrowDown' });
      yield* play.fire(menu, 'keydown', { key: 'ArrowDown' });
      yield* play.fire(menu, 'keydown', { key: 'End' });
      yield* play.fire(menu, 'keydown', { key: 'Enter' });
      expect(() => play.root.get(menu)).toThrow();
      expect(
        play.root.get(HtmlLocator.role('button', { name: 'Pass: Drop-in' })).attrs?.[
          'aria-expanded'
        ],
      ).toBe('false');

      yield* play.click(HtmlLocator.role('button', { name: 'Pass: Drop-in' }));
      yield* play.fire(menu, 'keydown', { key: '3' });
      yield* play.click(HtmlLocator.role('menuitemradio', { name: '30-day pass' }));
      expect(
        play.root.get(HtmlLocator.role('button', { name: 'Pass: 30-day pass' })),
      ).toBeDefined();
    }),
  ));

test('web gooey-dropdown closes on an outside press and reports the chosen value', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Reported, {});
      yield* play.click(HtmlLocator.role('button', { name: 'Pass: Unlimited' }));
      const trigger = HtmlLocator.role('button', { name: 'Pass: Unlimited' });
      expect(play.root.get(trigger).attrs?.['aria-expanded']).toBe('true');
      yield* play.fire(HtmlLocator.role('menu'), 'keydown', { key: 'Escape' });
      expect(play.root.get(trigger).attrs?.['aria-expanded']).toBe('false');
      yield* play.click(trigger);
      yield* play.click(HtmlLocator.role('menuitemradio', { name: 'Drop-in' }));
      expect(play.root.text()).toContain('pass drop-in');
    }),
  ));

test('web wheel-picker steps with keys, buttons, rows and the wheel, looping or stopping at the ends', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('wheel-picker'), {});
      const hour = HtmlLocator.role('spinbutton', { name: 'Hour' });
      const minute = HtmlLocator.role('spinbutton', { name: 'Minute' });
      const period = HtmlLocator.role('spinbutton', { name: 'AM or PM' });
      const text = (locator: typeof hour) => play.root.get(locator).attrs?.['aria-valuetext'];

      expect(play.root.get(HtmlLocator.role('group', { name: 'Alarm time' }))).toBeDefined();
      expect([text(hour), text(minute), text(period)]).toEqual(['09', '30', 'AM']);

      yield* play.fire(hour, 'keydown', { key: 'ArrowDown' });
      expect(text(hour)).toBe('10');
      yield* play.fire(hour, 'keydown', { key: 'PageDown' });
      expect(text(hour)).toBe('03');
      yield* play.fire(hour, 'keydown', { key: 'Home' });
      expect(text(hour)).toBe('01');
      yield* play.fire(hour, 'keydown', { key: 'ArrowUp' });
      expect(text(hour)).toBe('12');

      yield* play.click(HtmlLocator.role('button', { name: 'Next Minute' }));
      expect(text(minute)).toBe('31');
      yield* play.click(HtmlLocator.role('button', { name: 'Previous Minute' }));
      yield* play.click(HtmlLocator.role('button', { name: 'Previous Minute' }));
      expect(text(minute)).toBe('29');

      yield* play.fire(period, 'keydown', { key: 'ArrowUp' });
      expect(text(period)).toBe('AM');
      yield* play.fire(period, 'keydown', { key: 'ArrowDown' });
      yield* play.fire(period, 'keydown', { key: 'ArrowDown' });
      expect(text(period)).toBe('PM');
      yield* play.fire(period, 'keydown', { key: 'a' });
      expect(text(period)).toBe('AM');

      yield* play.fire(minute, 'keydown', { key: 'ArrowDown' });
      expect(text(minute)).toBe('30');
    }),
  ));

test('web wheel-picker reports every change with the value of each column', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Reported, {});
      expect(play.root.text()).toContain('time none');
      yield* play.fire(HtmlLocator.role('spinbutton', { name: 'Hour' }), 'keydown', {
        key: 'ArrowDown',
      });
      expect(play.root.text()).toContain('time hour 10');
    }),
  ));
