import { expect, test } from 'bun:test';

import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryDisclosures } from '@/src/gallery-disclosures';

const AccordionPage = Html.component({
  name: 'AccordionLevelTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({ init: () => null, update: {}, view: (h) => galleryDisclosures(h).accordion() });

const run = (effect: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(effect).pipe(Effect.provide(TestHost.layer())));

test('an accordion at heading level 2 puts each trigger in an h2 with its meta', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(AccordionPage, {});
      const meta = play.root.get(Locator.text('12 files'));
      const source = Locator.all(play.root.container, Locator.tag('button')).find((node) =>
        Locator.textOf(node).startsWith('Source'),
      );
      expect(source?.parent?.tag).toBe('h2');
      expect(Locator.textOf(source ?? meta)).toContain('12 files');
      const before = play.root.get(HtmlLocator.role('button', { name: 'Is it accessible?' }));
      expect(before.parent?.tag).toBe('h3');
    }),
  ));
