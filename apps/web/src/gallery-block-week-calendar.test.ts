import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockWeekCalendar } from '@/src/gallery-block-week-calendar';

const Demo = Html.component({
  name: 'BlockWeekCalendarTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockWeekCalendar(h)['block-week-calendar'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });

test('web week calendar switches views and steps across date ranges', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Harbour Street clinic');
      expect(play.root.text()).toContain('Nov 9 to Nov 15, 2026');
      expect(play.root.text()).toContain('Back pain, A. Nowak');

      yield* play.click(button('Next range'));
      expect(play.root.text()).toContain('Nov 16 to Nov 22, 2026');
      yield* play.click(button('Today'));
      expect(play.root.text()).toContain('Nov 9 to Nov 15, 2026');

      yield* play.click(HtmlLocator.role('radio', { name: 'Day' }));
      expect(play.root.text()).toContain('Wed, Nov 11');

      yield* play.click(HtmlLocator.role('radio', { name: 'Agenda' }));
      expect(play.root.text()).toContain('Nothing booked');
    }),
  ));

test('web week calendar drafts and saves a new visit', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('New event'));
      const titleInput = HtmlLocator.role('textbox', { name: 'Event title' });
      yield* play.fire(titleInput, 'input', { value: 'Wrist check, E. Park' });
      yield* play.click(HtmlLocator.role('radio', { name: 'Dr. Tomas Reyes' }));
      yield* play.fire(HtmlLocator.role('form', { name: 'New event' }), 'submit');

      expect(play.root.text()).toContain('Added Wrist check, E. Park.');
      expect(play.root.text()).toContain('Wrist check, E. Park');
    }),
  ));
