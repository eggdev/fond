import { expect, test } from 'bun:test';

import { Effect, Layer } from 'effect';
import type { Scope } from 'effect';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { NotesListProposal } from '@/src/proposals/notes-list';

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const section = (id: string) => Locator.attr('aria-labelledby', `proposal-${id}`);
const figures = (id: string) => Locator.inside(section(id), Locator.tag('figure'));

test('the notes-list proposal shows today and three directions, a pick and one question', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(NotesListProposal, {});
      const headings = ['Today', 'A. Spaces rail', 'B. Composer first', 'C. Spaces overview'];
      for (const heading of headings) {
        expect(play.root.all(HtmlLocator.role('heading', { name: heading }))).toHaveLength(1);
      }
      expect(play.root.text()).toContain('Recommended');
      const question = HtmlLocator.role('heading', { name: 'Which direction: A, B or C?' });
      expect(play.root.all(question)).toHaveLength(1);
    }),
  ));

test('each direction shows both widths and every state it has', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(NotesListProposal, {});
      // Phone and desktop, then the states. A adds "Not joined", B an open note and browsing, C two levels.
      const expected = { today: 4, a: 8, b: 12, c: 10 };
      for (const [id, count] of Object.entries(expected)) {
        expect(play.root.all(figures(id))).toHaveLength(count);
      }
      expect(play.root.all(HtmlLocator.role('button', { name: 'Join space' }))).toHaveLength(3);
      // A and B show the labelled composer in every frame of a joined space, C inside a space.
      expect(play.root.all(HtmlLocator.role('button', { name: 'Add note' }))).toHaveLength(19);
    }),
  ));
