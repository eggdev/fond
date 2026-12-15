import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockSupportWidget } from '@/src/gallery-block-support-widget';

const Demo = Html.component({
  name: 'BlockSupportWidgetTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSupportWidget(h)['block-support-widget'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

test('web support widget opens, searches articles, opens one and chats with the team', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Scheduled exports');

      yield* play.click(HtmlLocator.role('button', { name: 'Help, 1 unread' }));
      expect(play.root.text()).toContain('Hi Lena, how can we help?');

      yield* play.type(HtmlLocator.role('combobox', { name: 'Search help articles' }), 'pause');
      expect(play.root.text()).toContain('1 article found');

      yield* play.click(HtmlLocator.role('option', { name: /Pause or resume/u }));
      expect(play.root.text()).toContain('Did this help?');

      yield* play.click(HtmlLocator.role('button', { name: 'Yes' }));
      expect(play.root.text()).toContain('Thanks. Glad it helped.');

      yield* play.click(HtmlLocator.role('button', { name: 'Back' }));
      yield* play.click(HtmlLocator.role('button', { name: 'Clear search' }));
      yield* play.click(HtmlLocator.role('button', { name: /Chat with the team/u }));
      expect(play.root.text()).toContain('Hi Lena, I saw the insurer export failed');

      yield* play.type(HtmlLocator.role('textbox', { name: 'Message the team' }), 'Yes please');
      yield* play.click(HtmlLocator.role('button', { name: 'Send' }));
      expect(play.root.text()).toContain('Priya is writing');

      yield* TestClock.adjust('2000 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('The insurer connection expired on Friday.');
    }),
  ));
