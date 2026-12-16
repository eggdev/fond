import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockWebhookTester } from '@/src/gallery-block-webhook-tester';

const Demo = Html.component({
  name: 'BlockWebhookTesterTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockWebhookTester(h)['block-webhook-tester'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });

test('web webhook tester validates JSON, toggles secret, signs and sends a test event', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Test a webhook');
      expect(play.root.text()).toContain('Valid JSON');
      expect(play.root.text()).toContain('whsec_test_••••••••••••3f9a');

      yield* play.click(button('Show signing secret'));
      expect(play.root.text()).toContain('a81c5e07d2b43f9a');

      const editor = HtmlLocator.role('textbox', { name: 'Test payload, JSON' });
      yield* play.fire(editor, 'input', { value: '{broken' });
      expect(play.root.text()).toContain('Invalid JSON:');
      expect(play.root.get(button('Send test event')).attrs).toHaveProperty('disabled');

      yield* play.fire(editor, 'input', {
        value: '{"id":"evt_1","type":"booking.created"}',
      });
      yield* play.click(button('Format'));
      yield* play.click(button('Send test event'));
      yield* TestClock.adjust('500 millis');
      yield* TestHost.settle;

      expect(play.root.text()).toContain('200 OK');
      expect(play.root.text()).toContain('Signature verified');

      yield* play.click(HtmlLocator.role('tab', { name: 'Request' }));
      expect(play.root.text()).toContain('Fernhill-Signature: t=');
    }),
  ));

test('web webhook tester retries a failed delivery', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('1 failed');
      yield* play.click(button(/^Retry patient\.updated/u));
      expect(play.root.text()).toContain('Retrying');
      yield* TestClock.adjust('800 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('All delivered');
    }),
  ));
