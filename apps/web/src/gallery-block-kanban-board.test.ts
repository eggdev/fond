import { expect, test } from 'bun:test';

import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockKanbanBoard } from '@/src/gallery-block-kanban-board';

const Demo = Html.component({
  name: 'BlockKanbanBoardTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockKanbanBoard(h)['block-kanban-board'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

test('web kanban board switches modes, opens card dialog, and adds a card', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Clinic app board');
      expect(play.root.text()).toContain('Patients can cancel from the reminder text');

      yield* play.click(HtmlLocator.role('radio', { name: 'Swimlanes' }));
      expect(play.root.text()).toContain('Urgent');
      expect(play.root.text()).toContain('Everything else');

      yield* play.click(HtmlLocator.role('button', { name: 'Add to To do' }));
      yield* play.fire(HtmlLocator.role('textbox', { name: 'New card title' }), 'input', {
        value: 'Send intake SMS',
      });
      yield* play.click(HtmlLocator.role('button', { name: 'Add card' }));
      expect(play.root.text()).toContain('Send intake SMS');
    }),
  ));
