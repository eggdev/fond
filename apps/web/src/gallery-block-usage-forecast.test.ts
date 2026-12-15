import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockUsageForecast } from '@/src/gallery-block-usage-forecast';

const Demo = Html.component({
  name: 'BlockUsageForecastTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockUsageForecast(h)['block-usage-forecast'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const last = (locator: Locator.Locator) =>
  Locator.make(`last ${locator.description}`, (root) => locator.all(root).slice(-1));
const first = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));

test('web usage forecast switches meters and updates headline and cost', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Usage this billing period');
      expect(play.root.text()).toContain('Text reminders reach the budget on Nov 6.');
      expect(play.root.text()).toContain('$44.85');

      yield* play.click(first(HtmlLocator.role('radio', { name: 'Video' })));
      expect(play.root.text()).toContain('Video visits stay under the budget this period.');
      expect(play.root.text()).toContain('None expected');

      yield* play.click(first(HtmlLocator.role('radio', { name: 'Forms' })));
      expect(play.root.text()).toContain('Intake forms passed the budget on');
    }),
  ));

test('web usage forecast asks for a budget, shows it at once and saves it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      const handle = first(HtmlLocator.role('slider', { name: 'Budget' }));
      expect(play.root.text()).toContain('Budget 8,000');

      yield* play.fire(handle, 'keydown', { key: 'End' });
      expect(play.root.text()).toContain('Budget 15,000 · Saving');
      expect(play.root.text()).toContain('Text reminders stay under the budget this period.');
      expect(play.root.text()).toContain('None expected');

      yield* play.click(first(HtmlLocator.role('radio', { name: 'Video' })));
      expect(play.root.text()).not.toContain('Saving');
      yield* play.click(first(HtmlLocator.role('radio', { name: 'Reminders' })));
      expect(play.root.text()).toContain('Budget 15,000 · Saving');

      yield* TestClock.adjust('600 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Budget 15,000');
      expect(play.root.text()).not.toContain('Saving');
    }),
  ));

test('web usage forecast shows loading, an error that retries and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.all(HtmlLocator.role('alert')).length).toBe(2);
      expect(play.root.text()).toContain(
        'Could not save the Reminders budget. It is still 8,000. Try again.',
      );
      const failedHandles = play.root
        .all(HtmlLocator.role('slider', { name: 'Budget' }))
        .filter((node) => node.attrs?.['aria-invalid'] === 'true');
      expect(failedHandles).toHaveLength(1);
      // The handle points at the note that says why it is invalid.
      const describedBy = failedHandles[0]?.attrs?.['aria-describedby'];
      expect(describedBy).toBeDefined();
      // On another meter the note still shows; only the failed meter's handle is invalid.
      yield* play.click(last(HtmlLocator.role('radio', { name: 'Video' })));
      expect(play.root.text()).toContain('Could not save the Reminders budget');
      expect(
        play.root
          .all(HtmlLocator.role('slider', { name: 'Budget' }))
          .filter((node) => node.attrs?.['aria-invalid'] === 'true'),
      ).toHaveLength(0);
      expect(play.root.text()).toContain(
        'Could not load usage. Usage is still counted. Try again.',
      );
      expect(play.root.text()).toContain('Nothing metered yet');

      yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      expect(play.root.all(HtmlLocator.role('slider', { name: 'Budget' })).length).toBe(3);
    }),
  ));
