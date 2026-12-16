import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockCustomerGalaxy } from '@/src/gallery-block-customer-galaxy';

const Demo = Html.component({
  name: 'BlockCustomerGalaxyTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockCustomerGalaxy(h)['block-customer-galaxy'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

/** The live block's control, the first of the frames on the page. */
const first = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));

test('web customer galaxy groups accounts, flies into cluster, and switches rank', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Every account at a glance');
      expect(play.root.text()).toContain('$413,874');
      expect(play.root.text()).toContain('1,800');
      expect(play.root.text()).toContain('1,800 accounts in 3 clusters by plan.');

      yield* play.click(HtmlLocator.role('button', { name: /^Group \$200,740 a month/u }));
      expect(play.root.text()).toContain('Group: 233 accounts, $200,740 a month.');

      yield* play.click(first(HtmlLocator.role('radio', { name: 'Health' })));
      expect(play.root.text()).toContain('1,800 accounts in 4 clusters by health.');

      yield* play.click(first(HtmlLocator.role('radio', { name: 'Accounts' })));
      expect(play.root.text()).toContain('936');
    }),
  ));

test('web customer galaxy shows loading, an error that retries, and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the accounts. Try again.');
      expect(play.root.text()).toContain('No accounts yet');

      yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
      expect(play.root.text()).not.toContain('Could not load the accounts');
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      expect(play.root.all(HtmlLocator.role('application')).length).toBe(2);
    }),
  ));
