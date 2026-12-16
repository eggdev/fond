import { expect, test } from 'bun:test';

import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockSecuritySettings } from '@/src/gallery-block-security-settings';

const Demo = Html.component({
  name: 'BlockSecuritySettingsTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSecuritySettings(h)['block-security-settings'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web security settings enables two-factor step by step', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Security for Amara Osei');
      expect(play.root.text()).toContain('Off');

      yield* play.click(button('Enable'));
      expect(play.root.text()).toContain('How should codes reach you?');

      yield* play.click(button('Continue'));
      expect(play.root.text()).toContain('6-digit code');

      yield* play.click(button('Confirm'));
      expect(play.root.text()).toContain('Enter the 6 digits the code shows.');

      yield* play.type(HtmlLocator.role('textbox', { name: '6-digit code' }), '123456');
      yield* play.click(button('Confirm'));
      expect(play.root.text()).toContain('7Q4M-2KXD');

      yield* play.click(button('Turn on'));
      expect(play.root.text()).toContain('Two-factor sign-in is on.');
    }),
  ));

test('web security settings revokes and undoes a device', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Windows desktop');

      yield* play.click(button('Revoke Windows desktop'));
      expect(play.root.text()).not.toContain('Edge on Windows');
      expect(play.root.text()).toContain('Signed out Windows desktop.');

      yield* play.click(button('Undo'));
      expect(play.root.text()).toContain('Edge on Windows');
    }),
  ));
