import { expect, test } from 'bun:test';

import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockSelectionToolbar } from '@/src/gallery-block-selection-toolbar';

const Demo = Html.component({
  name: 'BlockSelectionToolbarTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSelectionToolbar(h)['block-selection-toolbar'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(TestHost.layer())));

const button = (name: string) => HtmlLocator.role('button', { name });

test('web selection toolbar starts with 2 selected and archives with undo', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Waiting list');
      expect(play.root.text()).toContain('8 requests for an earlier slot');
      expect(play.root.text()).toContain('2 of 8');
      expect(play.root.text()).toContain('2 requests selected');

      yield* play.click(button('Archive'));
      expect(play.root.text()).toContain('6 requests for an earlier slot');
      expect(play.root.text()).toContain('2 requests archived');
      expect(play.root.text()).not.toContain('Amara Okafor');

      yield* play.click(button('Undo'));
      expect(play.root.text()).toContain('8 requests for an earlier slot');
      expect(play.root.text()).toContain('Amara Okafor');
    }),
  ));

test('web selection toolbar clears and offers slots', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('Clear selection'));
      expect(play.root.text()).toContain('Select all');
      expect(play.root.text()).not.toContain('requests selected');

      yield* play.click(HtmlLocator.role('checkbox', { name: 'Select all requests' }));
      expect(play.root.text()).toContain('8 of 8');

      yield* play.click(button('Offer slot'));
      expect(play.root.text()).toContain('Slot offers sent to 8 requests.');
    }),
  ));
