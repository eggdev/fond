import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockApiKeys } from '@/src/gallery-block-api-keys';

const Demo = Html.component({
  name: 'BlockApiKeysTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockApiKeys(h)['block-api-keys'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web api keys flags an unused key and creates a key with a one-time secret', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Unused for 143 days');
      expect(play.root.text()).toContain('fh_live_••••3f9a');

      yield* play.click(button('Create key'));
      yield* play.fire(HtmlLocator.role('form', { name: 'Create an API key' }), 'submit');
      expect(play.root.text()).toContain('Name the key so you can tell it apart later.');

      yield* play.fire(HtmlLocator.role('textbox', { name: 'Key name' }), 'input', {
        value: 'Front desk tablet',
      });
      yield* play.click(HtmlLocator.role('radio', { name: 'Live' }));
      yield* play.fire(HtmlLocator.role('form', { name: 'Create an API key' }), 'submit');
      expect(play.root.text()).toContain('Front desk tablet is ready');
      expect(play.root.text()).toContain('Copy the secret now.');
      expect(play.root.text()).toMatch(/fh_live_[a-z2-7]{32}/u);
      expect(play.root.get(button('Create key')).attrs).toHaveProperty('disabled');

      yield* play.click(button('I saved it'));
      expect(play.root.text()).toContain('Secret hidden. Only the last four characters are kept.');
      expect(play.root.text()).not.toContain('Copy the secret now.');
      expect(play.root.text()).toContain('Front desk tablet');
    }),
  ));

test('web api keys needs a second step to revoke a key', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('Show details for Reminder sender'));
      expect(play.root.text()).toContain('Tom Okafor');
      expect(play.root.text()).toContain('6,310');

      yield* play.click(button('Revoke Reminder sender'));
      expect(play.root.text()).toContain('Revoke now');
      yield* play.click(button('Keep key'));
      expect(play.root.text()).not.toContain('Revoke now');
      expect(play.root.text()).toContain('Reminder sender');

      yield* play.click(button('Revoke Reminder sender'));
      yield* play.click(button('Revoke now'));
      expect(play.root.text()).toContain(
        'Reminder sender revoked. Anything still using it stops working.',
      );
      expect(play.root.text()).not.toContain('fh_live_••••b21e');
    }),
  ));
