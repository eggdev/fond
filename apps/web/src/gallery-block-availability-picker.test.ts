import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockAvailabilityPicker } from '@/src/gallery-block-availability-picker';

const Demo = Html.component({
  name: 'BlockAvailabilityPickerTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAvailabilityPicker(h)['block-availability-picker'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web availability picker opens on a slot everyone can make', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Wednesday, Nov 18, 9:00 AM to 9:45 AM');
      expect(play.root.text()).not.toContain('would miss it');
      expect(
        play.root.get(HtmlLocator.role('radio', { name: 'Wednesday, Nov 18, 4 open slots' })).attrs,
      ).toHaveProperty('aria-checked', 'true');
    }),
  ));

test('web availability picker names who would miss a slot and confirms the choice', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(HtmlLocator.role('radio', { name: 'Thursday, Nov 19, 1 open slot' }));
      expect(play.root.text()).toContain('Thursday, Nov 19, 12:00 PM to 12:45 PM');

      yield* play.click(
        HtmlLocator.role('radio', {
          name: '10:00 AM to 10:45 AM. Ines and Noor and Lena are busy.',
        }),
      );
      expect(play.root.text()).toContain('3 of 4 people would miss it');

      yield* play.click(HtmlLocator.role('button', { name: 'Confirm time' }));
      expect(play.root.text()).toContain('Invites sent for Thursday, Nov 19, 10:00 AM to 10:45 AM');
      expect(play.root.get(HtmlLocator.role('button', { name: 'Confirmed' })).attrs).toHaveProperty(
        'disabled',
      );

      yield* play.click(HtmlLocator.role('radio', { name: 'Friday, Nov 20, 2 open slots' }));
      expect(play.root.text()).not.toContain('Invites sent');
    }),
  ));
