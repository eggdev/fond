import { expect, test } from 'bun:test';

import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockSidebar } from '@/src/gallery-block-sidebar';

const Demo = Html.component({
  name: 'BlockSidebarTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSidebar(h)['block-sidebar'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web sidebar switches layouts, picks nav items, and folds', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Sidebars');
      expect(play.root.text()).toContain('Harbour Street');

      yield* play.click(button('Fold sidebar'));
      expect(play.root.get(button('Unfold sidebar'))).toBeDefined();

      yield* play.click(HtmlLocator.role('tab', { name: 'Inbox' }));
      expect(play.root.text()).toContain("Can I move Thursday's visit?");

      yield* play.click(button('Reply'));
      expect(play.root.text()).toContain('Reply to Amara Okafor started.');

      yield* play.click(HtmlLocator.role('tab', { name: 'Docs' }));
      expect(play.root.text()).toContain('Set up your clinic');
    }),
  ));
