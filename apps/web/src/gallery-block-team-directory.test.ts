import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockTeamDirectory } from '@/src/gallery-block-team-directory';

const Demo = Html.component({
  name: 'BlockTeamDirectoryTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockTeamDirectory(h)['block-team-directory'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

test('web team directory filters by group and search, updates profile, and copies email', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Directory 12 people');
      expect(play.root.text()).toContain('Rewriting the post-surgery knee protocol');

      yield* play.click(HtmlLocator.role('radio', { name: 'Operations2' }));
      expect(play.root.text()).toContain('Room usage review for spring');

      const searchBox = HtmlLocator.role('searchbox', { name: 'Search people' });
      yield* play.fire(searchBox, 'input', { value: 'Elif' });
      expect(play.root.text()).toContain('Closing October invoices');

      yield* play.click(HtmlLocator.role('button', { name: "Copy Elif Demir's email" }));
      expect(play.root.text()).toContain('Copied');
      yield* TestClock.adjust('1600 millis');
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Copied elif.demir@harbourstreet.clinic');
    }),
  ));
