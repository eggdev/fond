import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockEnvVariables } from '@/src/gallery-block-env-variables';

const Demo = Html.component({
  name: 'BlockEnvVariablesTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockEnvVariables(h)['block-env-variables'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web env variables searches, adds variable, and switches to compare view', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('DATABASE_URL');
      expect(play.root.text()).toContain('6 keys in 3 environments');

      yield* play.type(HtmlLocator.role('textbox', { name: 'Search keys' }), 'SMS');
      expect(play.root.text()).toContain('SMS_SENDER_KEY');
      expect(play.root.text()).not.toContain('DATABASE_URL');

      yield* play.type(HtmlLocator.role('textbox', { name: 'Search keys' }), '');
      yield* play.click(button('Add variable'));
      yield* play.type(HtmlLocator.role('textbox', { name: 'Key' }), 'clinic timezone');
      yield* play.type(HtmlLocator.role('textbox', { name: 'Value' }), 'Europe/Dublin');
      yield* play.fire(HtmlLocator.role('form', { name: 'Add a variable' }), 'submit', {});
      expect(play.root.text()).toContain('CLINIC_TIMEZONE');

      yield* play.click(HtmlLocator.role('radio', { name: 'Compare' }));
      expect(play.root.text()).toContain('Differs');
    }),
  ));
