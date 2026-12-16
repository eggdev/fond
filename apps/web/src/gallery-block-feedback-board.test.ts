import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockFeedbackBoard } from '@/src/gallery-block-feedback-board';

const Demo = Html.component({
  name: 'BlockFeedbackBoardTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockFeedbackBoard(h)['block-feedback-board'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web feedback board filters, votes, comments, and posts a new request', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Requests from clinics');
      expect(play.root.text()).toContain("Two-way sync with the clinic's own calendar");

      yield* play.click(
        HtmlLocator.role('button', {
          name: /Vote for Two-way sync with the clinic's own calendar/u,
        }),
      );
      expect(play.root.text()).toContain('419');

      yield* play.click(
        HtmlLocator.role('button', {
          name: /Read comments on Two-way sync with the clinic's own calendar/u,
        }),
      );
      expect(play.root.text()).toContain('We keep two calendars at Mill Lane today.');

      yield* play.fire(
        HtmlLocator.label("Add a comment on Two-way sync with the clinic's own calendar"),
        'input',
        { value: 'Big help for us too' },
      );
      yield* play.click(HtmlLocator.role('button', { name: 'Comment' }));
      expect(play.root.text()).toContain('Big help for us too');

      yield* play.click(HtmlLocator.role('button', { name: 'New request' }));
      yield* play.fire(HtmlLocator.label('Your idea'), 'input', {
        value: 'SMS reminders in Spanish',
      });
      yield* play.click(HtmlLocator.role('button', { name: 'Post idea' }));
      expect(play.root.text()).toContain('SMS reminders in Spanish');
    }),
  ));
