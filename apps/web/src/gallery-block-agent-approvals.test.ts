import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockAgentApprovals } from '@/src/gallery-block-agent-approvals';

const Demo = Html.component({
  name: 'BlockAgentApprovalsTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAgentApprovals(h)['block-agent-approvals'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });
const queue = HtmlLocator.role('region', { name: 'Approval queue' });
const request = (title: string) => HtmlLocator.role('region', { name: `Request: ${title}` });
const key = (value: string) => ({
  key: value,
  editable: false,
  meta: false,
  ctrl: false,
  alt: false,
});

test('web approvals open on the first request and J and K step through the queue', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('5 waiting for a decision');
      expect(play.root.get(request('Send reminder texts to 42 patients'))).toBeDefined();

      yield* play.fire(queue, 'keydown', key('j'));
      expect(play.root.get(request("Move Dr Okafor's Thursday visits"))).toBeDefined();
      yield* play.fire(queue, 'keydown', key('k'));
      yield* play.fire(queue, 'keydown', key('k'));
      expect(play.root.get(request('Send reminder texts to 17 patients'))).toBeDefined();

      yield* play.click(button(/^Refund a booking deposit/u));
      expect(play.root.get(request('Refund a booking deposit'))).toBeDefined();
    }),
  ));

test('web approvals send an answer, settle it and take it back with Undo', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.fire(queue, 'keydown', key('a'));
      expect(play.root.text()).toContain('4 waiting for a decision');
      expect(play.root.text()).toContain('Approving');
      expect(play.root.text()).toContain('Sending answers');
      expect(play.root.get(request("Move Dr Okafor's Thursday visits"))).toBeDefined();

      yield* TestClock.adjust('900 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Approved');
      expect(play.root.text()).not.toContain('Sending answers');

      yield* play.click(button('Undo: Send reminder texts to 42 patients'));
      expect(play.root.text()).toContain('5 waiting for a decision');
      expect(play.root.get(request('Send reminder texts to 42 patients'))).toBeDefined();

      yield* play.click(button(/^Deny/u));
      expect(play.root.text()).toContain('Denying');
    }),
  ));

test('web approvals edit an argument and keep it, and Always allow adds a rule', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button('Edit send at'));
      const field = HtmlLocator.label('Send at for messages.send_batch');
      yield* play.fire(field, 'input', { value: '18:15 today' });
      yield* play.fire(field, 'keydown', { key: 'Enter' });
      expect(play.root.text()).toContain('18:15 today');
      expect(play.root.text()).not.toContain('17:30 today');

      yield* play.click(button(/^Allow rules/u));
      expect(play.root.get(button('Remove the rule for diary.read'))).toBeDefined();
    }),
  ));

test('web approvals approve and add a rule from the Always allow menu', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(button(/^Always allow/u));
      yield* play.click(HtmlLocator.role('menuitem', { name: 'For every agent' }));
      expect(play.root.text()).toContain('messages.send_batch runs without asking for every agent');
      expect(play.root.text()).toContain('4 waiting for a decision');
      expect(play.root.text()).toContain('Approving');
      expect(play.root.get(button('Remove the rule for messages.send_batch'))).toBeDefined();
    }),
  ));
