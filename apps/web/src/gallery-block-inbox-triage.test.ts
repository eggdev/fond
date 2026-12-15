import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockInboxTriage } from '@/src/gallery-block-inbox-triage';

const Demo = Html.component({
  name: 'BlockInboxTriageTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockInboxTriage(h)['block-inbox-triage'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });

test('web inbox triage opens message, archives, undoes, and switches folders', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Harbour Street inbox');
      expect(play.root.text()).toContain('unread');

      yield* play.click(button(/Grace Whitfield/u));
      expect(play.root.text()).toContain('Snooze until Monday');

      yield* play.click(button('Archive'));
      expect(play.root.text()).toContain("Archived: Can I move Thursday's physio?");

      yield* play.click(button('Undo'));
      expect(play.root.text()).toContain("Undone: Can I move Thursday's physio?");
      expect(play.root.text()).toContain('Grace Whitfield');

      yield* play.click(HtmlLocator.role('tab', { name: /Snoozed/u }));
      expect(play.root.text()).toContain('Ines Varga');
    }),
  ));
