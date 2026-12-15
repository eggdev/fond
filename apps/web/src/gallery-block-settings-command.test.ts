import { expect, test } from 'bun:test';

import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockSettingsCommand } from '@/src/gallery-block-settings-command';

const Demo = Html.component({
  name: 'BlockSettingsCommandTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSettingsCommand(h)['block-settings-command'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web settings command renders sections and opens search dialog', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Workspace settings');
      expect(play.root.text()).toContain('Workspace name');
      expect(play.root.text()).toContain('Online booking');

      yield* play.click(button('Booking'));
      expect(play.root.get(button('Booking')).attrs?.['aria-current']).toBe('true');

      yield* play.click(button('Search settings'));
      expect(play.root.get(HtmlLocator.role('dialog'))).toBeDefined();
    }),
  ));
