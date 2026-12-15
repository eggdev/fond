import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockHelpCenter } from '@/src/gallery-block-help-center';

const Demo = Html.component({
  name: 'BlockHelpCenterTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockHelpCenter(h)['block-help-center'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });

test('web help center searches, opens topic and article, and records helpfulness', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('What can we help you with?');
      expect(play.root.text()).toContain('Browse by topic');

      yield* play.click(button('reminders'));
      expect(play.root.text()).toContain('Change when reminders are sent');

      yield* play.click(button('Clear search'));
      yield* play.click(button(/Getting started/u));
      expect(play.root.text()).toContain('Set up your first clinic');

      yield* play.click(button(/Set up your first clinic/u));
      expect(play.root.text()).toContain('Was this article helpful?');

      yield* play.click(button('Yes'));
      expect(play.root.text()).toContain(
        'Thank you. Your answer goes straight to the team that writes these.',
      );

      yield* play.click(button('Getting started'));
      expect(play.root.text()).toContain('Invite your front desk team');
    }),
  ));
