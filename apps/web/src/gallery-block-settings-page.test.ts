import { expect, test } from 'bun:test';

import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockSettingsPage } from '@/src/gallery-block-settings-page';

const Demo = Html.component({
  name: 'BlockSettingsPageTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSettingsPage(h)['block-settings-page'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web settings page switches tabs and saves photo changes', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Account settings');
      expect(play.root.text()).toContain('Your profile');
      expect(play.root.text()).toContain('Square photos work best.');

      yield* play.click(button('Remove'));
      expect(play.root.text()).toContain('unsaved change');
      expect(play.root.text()).toContain('No photo. Patients see your initials.');

      yield* play.click(button('Save'));
      expect(play.root.text()).toContain('1 change saved.');

      yield* play.click(HtmlLocator.role('tab', { name: 'Notifications' }));
      expect(play.root.text()).toContain('New bookings');
      yield* play.click(HtmlLocator.role('tab', { name: 'Billing' }));
      expect(play.root.text()).toContain('Billing details');
    }),
  ));

test('web settings page discards unsaved toggle changes', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(HtmlLocator.role('tab', { name: 'Security' }));
      yield* play.click(HtmlLocator.role('switch', { name: 'Lock after 10 minutes' }));
      expect(play.root.text()).toContain('unsaved change');

      yield* play.click(button('Discard'));
      expect(play.root.text()).not.toContain('unsaved change');
    }),
  ));
