import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockActivityFeed } from '@/src/gallery-block-activity-feed';

const Demo = Html.component({
  name: 'BlockActivityFeedTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockActivityFeed(h)['block-activity-feed'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const tab = (name: string) => HtmlLocator.role('tab', { name: new RegExp(`^${name}`, 'u') });
const status = HtmlLocator.role('status');
const rowOf = (name: RegExp) => HtmlLocator.role('button', { name });

test('web feed filters by kind and opens an event, which marks it read', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(Locator.textOf(play.root.get(status))).toMatch(/^5/u);
      expect(play.root.text()).toContain('Tomás Reyes');

      yield* play.click(tab('Comments'));
      expect(play.root.get(tab('Comments')).attrs?.['aria-selected']).toBe('true');
      expect(play.root.text()).toContain('Amara Osei');
      expect(play.root.text()).not.toContain('Tomás Reyes');

      const row = rowOf(/Amara Osei commented on Reminder timing/u);
      expect(play.root.get(row).attrs?.['aria-expanded']).toBe('false');
      yield* play.click(row);
      expect(play.root.get(row).attrs?.['aria-expanded']).toBe('true');
      expect(play.root.text()).toContain('Harbour Street lost four slots');
      expect(Locator.textOf(play.root.get(status))).toMatch(/^4/u);
      yield* play.click(row);
      expect(play.root.get(row).attrs?.['aria-expanded']).toBe('false');
    }),
  ));

test('web feed marks everything read and disables the button', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(HtmlLocator.role('button', { name: 'Mark all read' }));
      expect(Locator.textOf(play.root.get(status))).toBe('All read');
      expect(
        play.root.get(HtmlLocator.role('button', { name: 'Mark all read' })).attrs,
      ).toHaveProperty('disabled');
    }),
  ));

test('web feed queues an update behind a pill, one at a time, until it is pressed', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('1 new update');
      expect(play.root.text()).not.toContain('Priya Nair commented');

      yield* play.click(HtmlLocator.role('button', { name: /new update/u }));
      expect(play.root.text()).toContain('Priya Nair');
      expect(play.root.text()).not.toContain('new update');

      yield* TestClock.adjust('4500 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('1 new update');
      expect(play.root.text()).not.toContain('Omar Haddad shared');

      yield* TestClock.adjust('4500 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('2 new updates');
    }),
  ));
