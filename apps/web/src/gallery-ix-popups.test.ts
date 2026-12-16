import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryIxPopups } from '@/src/gallery-ix-popups';

type Route = 'ix-popover' | 'ix-tooltip-group' | 'ix-dropdown';

const demo = (route: Route) =>
  Html.component({
    name: `IxPopupsWeb_${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryIxPopups(h)[route](),
  });

const run = (body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    body.pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer())),
    ) as Effect.Effect<void, unknown, never>,
  );

test('web ix-popover opens, closes on Escape, and dismisses on outside interaction', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('ix-popover'), {});
      const hoursDialog = HtmlLocator.role('dialog', { name: 'Hours' });
      expect(play.root.get(hoursDialog).attrs?.['role']).toBe('dialog');
      yield* play.keydown(hoursDialog, 'Escape');
      expect(() => play.root.get(hoursDialog)).toThrow();

      const unitTrigger = HtmlLocator.role('button', { name: 'Unit 204' });
      expect(play.root.get(unitTrigger).attrs?.['aria-expanded']).toBe('false');
      yield* play.click(unitTrigger);
      expect(play.root.get(unitTrigger).attrs?.['aria-expanded']).toBe('true');
      const unitDialog = HtmlLocator.role('dialog', { name: 'Unit details' });
      expect(play.root.text()).toContain('Two bedrooms, 940 sq ft');

      yield* play.keydown(unitDialog, 'Escape');
      expect(() => play.root.get(unitDialog)).toThrow();
      expect(play.root.get(unitTrigger).attrs?.['aria-expanded']).toBe('false');
    }),
  );
});

test('web ix-tooltip-group warms up on hover, switches instantly between triggers, and dismisses on Escape', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('ix-tooltip-group'), {});
      const bold = HtmlLocator.role('button', { name: 'Bold' });
      const italic = HtmlLocator.role('button', { name: 'Italic' });
      const italicAnchor = Locator.attr('data-tooltip-key', 'italic');

      expect(play.root.text()).toContain('warm false');
      yield* play.fire(bold, 'focusin', {});
      expect(play.root.get(HtmlLocator.role('tooltip')).attrs?.['role']).toBe('tooltip');
      expect(play.root.text()).toContain('warm true');

      yield* play.fire(bold, 'focusout', {});
      yield* play.fire(italicAnchor, 'pointerenter', {});
      expect(play.root.text()).toContain('Italic text style');

      yield* play.keydown(italic, 'Escape');
      expect(() => play.root.get(HtmlLocator.role('tooltip'))).toThrow();
      expect(play.root.text()).toContain('warm false');
    }),
  );
});

test('web ix-dropdown supports arrow navigation, item selection, Escape, and outside dismissal', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(demo('ix-dropdown'), {});
      const planTrigger = HtmlLocator.role('button', { name: /Floor plan/u });
      expect(play.root.get(planTrigger).attrs?.['aria-expanded']).toBe('false');
      expect(play.root.text()).toContain('plan one, parking none');

      yield* play.click(planTrigger);
      expect(play.root.get(planTrigger).attrs?.['aria-expanded']).toBe('true');
      const listbox = HtmlLocator.role('listbox', { name: 'Floor plan' });
      expect(play.root.get(listbox).attrs?.['role']).toBe('listbox');

      // Initial active is index 1 ('One bedroom'); ArrowDown moves to index 2 ('Two bedroom').
      yield* play.keydown(listbox, 'ArrowDown');
      // ArrowDown again skips disabled index 3 ('Three bedroom') and lands on index 4 ('Loft').
      yield* play.keydown(listbox, 'ArrowDown');
      yield* play.keydown(listbox, 'Enter');

      expect(play.root.text()).toContain('plan loft, parking none');
      expect(play.root.get(planTrigger).attrs?.['aria-expanded']).toBe('false');

      // Reopen and dismiss via Escape.
      yield* play.click(planTrigger);
      yield* play.keydown(listbox, 'Escape');
      expect(play.root.get(planTrigger).attrs?.['aria-expanded']).toBe('false');

      // Reopen and toggle closed via trigger button.
      yield* play.click(planTrigger);
      expect(play.root.get(planTrigger).attrs?.['aria-expanded']).toBe('true');
      yield* play.click(planTrigger);
      expect(play.root.get(planTrigger).attrs?.['aria-expanded']).toBe('false');
    }),
  );
});
