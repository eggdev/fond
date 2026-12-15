import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockTeamMembers } from '@/src/gallery-block-team-members';

const Demo = Html.component({
  name: 'BlockTeamMembersTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockTeamMembers(h)['block-team-members'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string) => HtmlLocator.role('button', { name });

test('web team members invites colleagues, filters the list, and supports undoable removal', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(
        play.root.get(
          HtmlLocator.role('img', { name: '7 members and 1 pending invites use 8 of 10 seats' }),
        ),
      ).toBeDefined();

      const emailBox = HtmlLocator.role('textbox', { name: 'Email addresses' });
      yield* play.fire(emailBox, 'input', { value: 'alex.chen@harbourstreet.clinic,' });
      expect(play.root.text()).toContain('alex.chen@harbourstreet.clinic');

      yield* play.click(button('Send invites'));
      expect(
        play.root.get(
          HtmlLocator.role('img', { name: '7 members and 2 pending invites use 9 of 10 seats' }),
        ),
      ).toBeDefined();
      expect(play.root.text()).toContain('1 invite sent as Practitioner.');

      const searchBox = HtmlLocator.role('searchbox', { name: 'Search members' });
      yield* play.fire(searchBox, 'input', { value: 'Priya' });
      expect(play.root.text()).toContain('Priya Raman');
      expect(play.root.text()).not.toContain('Tomas Lindqvist');

      yield* play.fire(searchBox, 'input', { value: '' });
      yield* play.click(button('Remove Tomas Lindqvist'));
      expect(play.root.text()).toContain('Removing in a moment');

      yield* play.click(button('Undo'));
      expect(play.root.text()).not.toContain('Removing in a moment');

      yield* play.click(button('Remove Tomas Lindqvist'));
      yield* TestClock.adjust('5000 millis');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Tomas Lindqvist');
    }),
  ));
