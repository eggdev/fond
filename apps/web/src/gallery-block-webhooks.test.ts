import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockWebhooks } from '@/src/gallery-block-webhooks';

const Demo = Html.component({
  name: 'BlockWebhooksTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockWebhooks(h)['block-webhooks'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });

test('web webhooks switches endpoints, inspects headers and retries a failed delivery', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('3 endpoints, 2 with failed deliveries');
      expect(play.root.text()).toContain('Front desk board');
      expect(play.root.text()).toContain('visit.checked_in');

      yield* play.click(HtmlLocator.role('tab', { name: 'Headers' }));
      expect(play.root.text()).toContain('Fernhill-Signature');
      expect(play.root.text()).toContain('Fernhill-Webhooks/2.4');

      yield* play.click(button(/^Retry visit\.checked_in/u));
      expect(play.root.text()).toContain('Retrying');
      yield* TestClock.adjust('1100 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('visit.checked_in delivered after a retry.');

      yield* play.click(button(/Billing sync/u));
      expect(play.root.text()).toContain('invoice.paid');
    }),
  ));

test('web webhooks validates and adds a new endpoint', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('Add endpoint'));
      yield* play.fire(HtmlLocator.role('form', { name: 'Add an endpoint' }), 'submit');
      expect(play.root.text()).toContain('Enter a name so you can find the endpoint in the list.');

      const inputs = play.root.all(HtmlLocator.role('textbox'));
      expect(inputs.length).toBe(2);
      yield* play.fire(HtmlLocator.role('textbox', { name: 'Name' }), 'input', {
        value: 'Room display',
      });
      yield* play.fire(HtmlLocator.role('textbox', { name: 'Endpoint address' }), 'input', {
        value: 'https://display.clinic.example/hooks',
      });
      yield* play.fire(HtmlLocator.role('form', { name: 'Add an endpoint' }), 'submit');
      expect(play.root.text()).toContain('4 endpoints');
      expect(play.root.text()).toContain('Room display');
      expect(play.root.text()).toContain('Nothing has been posted to this endpoint yet.');
    }),
  ));
