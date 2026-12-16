import { expect, test } from 'bun:test';

import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockProjectBoard } from '@/src/gallery-block-project-board';

const Demo = Html.component({
  name: 'BlockProjectBoardTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockProjectBoard(h)['block-project-board'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

test('web project board moves tasks, filters my work, and adds a task', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Booking sprint 14');
      expect(play.root.text()).toContain('of 23 points done this sprint');

      yield* play.click(
        HtmlLocator.role('button', {
          name: 'Move "Front desk can rebook a missed visit in one step" to Done',
        }),
      );
      expect(play.root.text()).toContain(
        'Moved "Front desk can rebook a missed visit in one step" to Done.',
      );

      yield* play.click(HtmlLocator.role('radio', { name: 'My work' }));
      expect(play.root.text()).not.toContain('Warn when two practitioners share a room');

      yield* play.click(HtmlLocator.role('button', { name: 'Add task' }));
      const titleInput = HtmlLocator.role('textbox', { name: 'New task title' });
      yield* play.fire(titleInput, 'input', { value: 'Verify SMS template' });
      yield* play.click(HtmlLocator.role('button', { name: 'Add' }));
      expect(play.root.text()).toContain('Verify SMS template');
    }),
  ));
