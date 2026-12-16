import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockMetricExplorer } from '@/src/gallery-block-metric-explorer';

const Demo = Html.component({
  name: 'BlockMetricExplorerTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMetricExplorer(h)['block-metric-explorer'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

/** The live block's control, the first of the frames on the page. */
const first = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));
const radio = (name: string) => first(HtmlLocator.role('radio', { name }));
const button = (name: string) => HtmlLocator.role('button', { name });
const chart = first(HtmlLocator.role('application'));

test('web metric explorer switches metrics and ranges', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Compare two weeks');
      expect(play.root.text()).toContain('Bookings by week');

      yield* play.click(radio('No-show rate'));
      expect(play.root.text()).toContain('No-show rate by week');

      yield* play.click(radio('12 weeks'));
      expect(play.root.text()).toContain('No-show rate by week');
      expect(play.root.text()).toMatch(/\d\.\d%/u);
    }),
  ));

test('web metric explorer pins a week with keyboard and clears pin', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.fire(chart, 'keydown', { key: 'ArrowLeft' });
      yield* play.fire(chart, 'keydown', { key: 'Enter' });
      expect(play.root.text()).toContain('Clear pin');
      expect(play.root.text()).toContain('The pinned week itself');

      yield* play.click(button('Clear pin'));
      expect(play.root.text()).not.toContain('Clear pin');
    }),
  ));

test('web metric explorer shows loading, an error that retries, and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the weeks. Try again.');
      expect(play.root.text()).toContain('No weeks yet');

      yield* play.click(button('Retry'));
      expect(play.root.text()).not.toContain('Could not load the weeks');
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      expect(play.root.all(HtmlLocator.role('application')).length).toBe(2);
    }),
  ));
