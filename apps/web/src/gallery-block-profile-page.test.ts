import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockProfilePage } from '@/src/gallery-block-profile-page';

const Demo = Html.component({
  name: 'BlockProfilePageTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockProfilePage(h)['block-profile-page'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

test('web profile page switches tabs, stars projects, and edits profile', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Amara Okafor');
      expect(play.root.text()).toContain('Signed off the new knee rehab plan');

      yield* play.click(HtmlLocator.role('tab', { name: 'Projects 4' }));
      expect(play.root.text()).toContain('Knee rehab protocol');

      yield* play.click(HtmlLocator.role('button', { name: 'Star Knee rehab protocol, 18 stars' }));
      expect(play.root.text()).toContain('Starred Knee rehab protocol.');

      yield* play.click(HtmlLocator.role('button', { name: 'Edit profile' }));
      const nameInput = HtmlLocator.role('textbox', { name: 'Name' });
      yield* play.fire(nameInput, 'input', { value: 'Amara K. Okafor' });
      yield* play.click(HtmlLocator.role('button', { name: 'Save profile' }));
      expect(play.root.text()).toContain('Amara K. Okafor');
    }),
  ));
