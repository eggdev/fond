import { expect, test } from 'bun:test';

import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockSpendAlert } from '@/src/gallery-block-spend-alert';

const Demo = Html.component({
  name: 'BlockSpendAlertTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSpendAlert(h)['block-spend-alert'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

test('web spend alert updates budget status, threshold, and channels', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Reminder text budget');
      expect(play.root.text()).toContain('Alert likely');
      expect(play.root.text()).toContain('To email, team chat');

      yield* play.type(HtmlLocator.role('textbox', { name: 'Monthly budget' }), '300');
      expect(play.root.text()).toContain('On track');

      yield* play.keydown(HtmlLocator.role('slider', { name: 'Alert threshold' }), 'ArrowRight');
      expect(play.root.text()).toContain('81%');

      yield* play.click(HtmlLocator.role('switch', { name: 'Text message' }));
      expect(play.root.text()).toContain('To email, team chat, text');
    }),
  ));
